// Stands in for Supabase on this computer: the same HTTP API the app calls, on top of
// the local test database. Real migrations, real row-level security, invented data.
//
//   node scripts/local/server.mjs          (see README.md in this folder)
import http from 'node:http'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { callFunction, outbox } from './functions.mjs'
import { Pg, lit, id } from './pgwire.mjs'

const PORT = Number(process.env.LOCAL_API_PORT || 54340)
const SECRET = 'local-only'
const pool = await Promise.all(Array.from({ length: 6 }, () => new Pg().connect()))
const admin = await new Pg().connect()

// A connection belongs to one request until it is done, so transactions never mix.
const idle = [...pool], waiting = []
async function withDb(fn) {
  const db = idle.pop() ?? await new Promise(r => waiting.push(r))
  try { return await fn(db) } finally { const next = waiting.shift(); if (next) next(db); else idle.push(db) }
}

// Test switches: POST /__local {"latency": 800, "fail": "invoices"}
const knobs = { latency: 0, fail: null }

// ---------- what the database looks like ----------
const meta = {
  columns: groupBy((await admin.query(`
    select c.relname as t, a.attname as c, format_type(a.atttypid, a.atttypmod) as type
      from pg_attribute a join pg_class c on c.oid = a.attrelid
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v') and a.attnum > 0 and not a.attisdropped
     order by c.relname, a.attnum`)).rows, 't'),
  fks: (await admin.query(`
    select con.conname as name, s.relname as t, d.relname as ref,
           (select attname from pg_attribute where attrelid = con.conrelid and attnum = con.conkey[1]) as c,
           (select attname from pg_attribute where attrelid = con.confrelid and attnum = con.confkey[1]) as refc
      from pg_constraint con join pg_class s on s.oid = con.conrelid join pg_class d on d.oid = con.confrelid
     where con.contype = 'f' and con.connamespace = 'public'::regnamespace and d.relnamespace = 'public'::regnamespace`)).rows,
  fns: Object.fromEntries((await admin.query(`
    select p.proname as name, p.prorettype::regtype::text as ret,
           (select jsonb_object_agg(n, t::regtype::text) from unnest(p.proargnames, p.proargtypes::oid[]) as x(n, t) where n is not null and t is not null) as args
      from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows.map(r => [r.name, { ret: r.ret, args: r.args ?? {} }]))
}
function groupBy(rows, key) { const m = {}; for (const r of rows) (m[r[key]] ??= []).push(r); return m }

// ---------- select=a,b:c,rel:table!hint(…) ----------
function splitTop(s) {
  const out = []; let depth = 0, cur = '', q = false, esc = false
  for (const ch of s) {
    if (esc) { cur += ch; esc = false; continue }
    if (q && ch === '\\') { cur += ch; esc = true; continue }
    if (ch === '"') q = !q
    if (!q && ch === '(') depth++
    if (!q && ch === ')') depth--
    if (!q && ch === ',' && depth === 0) { out.push(cur); cur = '' } else cur += ch
  }
  if (cur.trim()) out.push(cur)
  return out.map(x => x.trim()).filter(Boolean)
}
function parseSelect(s) {
  return splitTop(s.replace(/\s+/g, '')).map(item => {
    const m = item.match(/^(?:([a-z_0-9]+):)?([a-z_0-9]+)(?:!([a-z_0-9]+))?\((.*)\)$/i)
    if (m) return { alias: m[1] ?? m[2], table: m[2], hint: m[3], children: parseSelect(m[4]) }
    const [a, b] = item.split(':')
    return { alias: b ? a : undefined, col: b ?? a }
  })
}
let aliasNo = 0
function jsonOf(table, nodes, t) {
  const parts = []
  if (nodes.some(n => n.col === '*')) parts.push(`to_jsonb(${t}.*)`)
  const pairs = []
  for (const n of nodes) {
    if (n.col === '*') continue
    if (n.col) {
      if (!meta.columns[table]?.some(c => c.c === n.col)) throw apiError(400, '42703', `column ${table}.${n.col} does not exist`)
      pairs.push(`${lit(n.alias ?? n.col)}, ${t}.${id(n.col)}`); continue
    }
    const e = `e${++aliasNo}`
    const out = meta.fks.filter(f => f.t === table && f.ref === n.table && (!n.hint || f.name === n.hint || f.c === n.hint))
    const back = meta.fks.filter(f => f.t === n.table && f.ref === table && (!n.hint || f.name === n.hint || f.c === n.hint))
    if (out.length + back.length === 0) throw apiError(400, 'PGRST200', `Could not find a relationship between '${table}' and '${n.table}'`)
    if (out.length > 1 || (!out.length && back.length > 1)) throw apiError(300, 'PGRST201', `More than one relationship between '${table}' and '${n.table}': ${[...out, ...back].map(f => f.name)}`)
    const inner = jsonOf(n.table, n.children, e)
    pairs.push(out.length
      ? `${lit(n.alias)}, (select ${inner} from public.${id(n.table)} ${e} where ${e}.${id(out[0].refc)} = ${t}.${id(out[0].c)})`
      : `${lit(n.alias)}, (select coalesce(jsonb_agg(${inner}), '[]'::jsonb) from public.${id(n.table)} ${e} where ${e}.${id(back[0].c)} = ${t}.${id(back[0].refc)})`)
  }
  for (let i = 0; i < pairs.length; i += 40) parts.push(`jsonb_build_object(${pairs.slice(i, i + 40).join(', ')})`)
  return parts.join(' || ') || `'{}'::jsonb`
}

// ---------- filters ----------
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike' }
function condition(t, col, expr) {
  let not = false
  if (expr.startsWith('not.')) { not = true; expr = expr.slice(4) }
  const op = expr.slice(0, expr.indexOf('.')), v = expr.slice(expr.indexOf('.') + 1)
  const c = `${t}.${id(col)}`
  let sql
  if (op === 'is') sql = `${c} is ${/^(null|true|false)$/i.test(v) ? v : 'null'}`
  else if (op === 'in') {
    const vals = splitTop(v.slice(1, -1)).map(x => x.replace(/^"|"$/g, ''))
    sql = vals.length ? `${c} in (${vals.map(lit).join(', ')})` : 'false'
  } else if (OPS[op]) sql = `${c} ${OPS[op]} ${lit(/like/.test(op) ? v.replaceAll('*', '%') : v)}`
  else throw apiError(400, 'PGRST100', `unknown filter ${op}`)
  return not ? `not (${sql})` : `(${sql})`
}
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])
function whereOf(t, params) {
  const out = []
  for (const [k, v] of params) {
    if (RESERVED.has(k)) continue
    if (k === 'or' || k === 'and') {
      const parts = splitTop(v.slice(1, -1)).map(p => {
        const i = p.indexOf('.')
        return condition(t, p.slice(0, i), p.slice(i + 1).replace(/"(.*)"$/s, (_, x) => x.replace(/\\(.)/gs, '$1')))
      })
      out.push(`(${parts.join(` ${k} `)})`)
    } else out.push(condition(t, k, v))
  }
  return out.length ? `where ${out.join(' and ')}` : ''
}
function orderOf(t, params) {
  const items = params.getAll('order').flatMap(s => s.split(',')).filter(Boolean).map(s => {
    const [c, ...mods] = s.split('.')
    return `${t}.${id(c)} ${mods.includes('desc') ? 'desc' : 'asc'}${mods.includes('nullsfirst') ? ' nulls first' : mods.includes('nullslast') ? ' nulls last' : ''}`
  })
  return items.length ? `order by ${items.join(', ')}` : ''
}

// ---------- running as somebody ----------
function apiError(status, code, message, extra = {}) { return Object.assign(new Error(message), { status, code, ...extra }) }
/** Runs one statement as the caller, under row-level security, and gives back its rows. */
async function rowsAs(claims, sql) {
  return withDb(async db => {
    try {
      await db.query(`begin; select set_config('request.jwt.claims', ${lit(claims ? JSON.stringify(claims) : '')}, true); set local role ${!claims ? 'anon' : claims.role === 'service_role' ? 'service_role' : 'authenticated'}`)
      const { rows } = await db.query(sql)
      await db.query('commit')
      return rows
    } catch (err) { await db.query('rollback').catch(() => {}); throw err }
  })
}

// ---------- REST ----------
async function rest(req, url, body, claims) {
  const table = url.pathname.slice('/rest/v1/'.length)
  const params = url.searchParams
  const prefer = String(req.headers.prefer ?? '')
  const single = String(req.headers.accept ?? '').includes('vnd.pgrst.object')

  if (table.startsWith('rpc/')) {
    const name = table.slice(4), fn = meta.fns[name]
    if (!fn) throw apiError(404, 'PGRST202', `Could not find the function public.${name}`)
    const args = Object.entries(body ?? {}).map(([k, v]) => {
      const type = fn.args[k]
      if (!type) throw apiError(404, 'PGRST202', `Function ${name} has no argument ${k}`)
      if (v === null || v === undefined) return `${id(k)} => null`
      if (type.endsWith('[]')) return `${id(k)} => array[${v.map(lit).join(', ')}]::${type}`
      return `${id(k)} => ${lit(type === 'jsonb' ? JSON.stringify(v) : v)}::${type}`
    })
    if (fn.ret === 'void') { await rowsAs(claims, `select public.${id(name)}(${args.join(', ')})`); return { status: 204 } }
    const rows = await rowsAs(claims, `select to_jsonb(public.${id(name)}(${args.join(', ')})) as j`)
    return { status: 200, json: rows[0]?.j ?? null }
  }
  if (!meta.columns[table]) throw apiError(404, 'PGRST205', `Could not find the table 'public.${table}'`)

  const nodes = parseSelect(params.get('select') || '*')
  const shape = rows => {
    if (!single) return { status: req.method === 'POST' ? 201 : 200, json: rows }
    if (rows.length !== 1) throw apiError(406, 'PGRST116', 'JSON object requested, multiple (or no) rows returned', { details: `The result contains ${rows.length} rows` })
    return { status: 200, json: rows[0] }
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    const where = whereOf('t', params)
    const headers = {}
    if (prefer.includes('count=exact')) {
      const [{ n }] = await rowsAs(claims, `select count(*) as n from public.${id(table)} t ${where}`)
      headers['content-range'] = `0-${Math.max(0, n - 1)}/${n}`
      if (req.method === 'HEAD') return { status: 200, headers }
    }
    const limit = Math.min(Number(params.get('limit') ?? 1000), 1000) // Supabase never returns more than 1000
    const rows = await rowsAs(claims, `select ${jsonOf(table, nodes, 't')} as j from public.${id(table)} t ${where} ${orderOf('t', params)} limit ${limit} offset ${Number(params.get('offset') ?? 0)}`)
    return { ...shape(rows.map(r => r.j)), headers }
  }

  const wantRows = prefer.includes('return=representation')
  const known = new Set(meta.columns[table].map(c => c.c))
  const colsOf = o => Object.keys(o).map(k => {
    if (!known.has(k)) throw apiError(400, 'PGRST204', `Could not find the '${k}' column of '${table}' in the schema cache`)
    return k
  })
  let write
  if (req.method === 'POST') {
    const list = Array.isArray(body) ? body : [body]
    const cols = [...new Set(list.flatMap(colsOf))]
    const conflict = params.get('on_conflict')
    const upsert = prefer.includes('resolution=merge-duplicates')
      ? ` on conflict (${(conflict ?? 'id').split(',').map(id).join(', ')}) do update set ${cols.map(c => `${id(c)} = excluded.${id(c)}`).join(', ')}` : ''
    write = `insert into public.${id(table)} (${cols.map(id).join(', ')}) select ${cols.map(id).join(', ')} from jsonb_populate_recordset(null::public.${id(table)}, ${lit(JSON.stringify(list))}::jsonb)${upsert} returning *`
    // Columns left out of the JSON take their defaults; ones sent as null stay null.
  } else if (req.method === 'PATCH') {
    const cols = colsOf(body)
    write = `update public.${id(table)} t set ${cols.map(c => `${id(c)} = r.${id(c)}`).join(', ')} from jsonb_populate_record(null::public.${id(table)}, ${lit(JSON.stringify(body))}::jsonb) r ${whereOf('t', params)} returning t.*`
  } else if (req.method === 'DELETE') {
    write = `delete from public.${id(table)} t ${whereOf('t', params)} returning t.*`
  } else throw apiError(405, 'PGRST117', 'Method not allowed')

  if (!wantRows) { await rowsAs(claims, write.replace(/ returning (t\.)?\*$/, '')); return { status: req.method === 'POST' ? 201 : 204 } }
  const rows = await rowsAs(claims, `with w as (${write}) select ${jsonOf(table, nodes, 'w')} as j from w`)
  return shape(rows.map(r => r.j))
}

// ---------- auth ----------
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url')
function tokenFor(user, role = 'authenticated') {
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, role, aud: 'authenticated', iat: now, exp: now + 86400 })}`
  return `${body}.${sign(body)}`
}
function claimsOf(req) {
  const t = String(req.headers.authorization ?? '').replace(/^Bearer /, '')
  const [h, p, s] = t.split('.')
  if (!s || sign(`${h}.${p}`) !== s) return null
  return JSON.parse(Buffer.from(p, 'base64url').toString())
}
const publicUser = u => ({
  id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.email_confirmed_at,
  app_metadata: { provider: 'email' }, user_metadata: u.raw_user_meta_data ?? {}, identities: [], created_at: u.created_at, updated_at: u.updated_at
})
const sessionOf = u => ({
  access_token: tokenFor(u), token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400,
  refresh_token: `r.${u.id}`, user: publicUser(u)
})
const userWhere = async w => (await admin.query(`select * from auth.users where ${w}`)).rows[0]
async function auth(req, url, body, claims) {
  const p = url.pathname.slice('/auth/v1'.length)
  if (p === '/token') {
    const u = url.searchParams.get('grant_type') === 'refresh_token'
      ? await userWhere(`id = ${lit(String(body.refresh_token).slice(2))}`)
      : await userWhere(`lower(email) = lower(${lit(body.email)}) and local_password = ${lit(body.password)}`)
    if (!u) return { status: 400, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } }
    await admin.query(`update auth.users set last_sign_in_at = now() where id = ${lit(u.id)}`)
    return { status: 200, json: sessionOf(u) }
  }
  if (p === '/signup') {
    if (await userWhere(`lower(email) = lower(${lit(body.email)})`)) return { status: 422, json: { code: 422, error_code: 'user_already_exists', msg: 'User already registered' } }
    const { rows: [u] } = await admin.query(`insert into auth.users (email, local_password, raw_user_meta_data) values (${lit(body.email)}, ${lit(body.password)}, ${lit(JSON.stringify(body.data ?? {}))}) returning *`)
    return { status: 200, json: sessionOf(u) }
  }
  if (p.startsWith('/admin/users')) {
    if (claims?.role !== 'service_role') return { status: 403, json: { code: 403, error_code: 'not_admin', msg: 'User not allowed' } }
    if (req.method === 'DELETE') { await admin.query(`delete from auth.users where id = ${lit(p.split('/').pop())}`); return { status: 200, json: {} } }
    if (await userWhere(`lower(email) = lower(${lit(body.email)})`)) return { status: 422, json: { code: 422, error_code: 'email_exists', msg: 'A user with this email address has already been registered' } }
    const { rows: [u] } = await admin.query(`insert into auth.users (email, local_password, raw_user_meta_data) values (${lit(body.email)}, ${lit(body.password)}, ${lit(JSON.stringify(body.user_metadata ?? {}))}) returning *`)
    return { status: 200, json: publicUser(u) }
  }
  if (p === '/recover') return { status: 200, json: {} }
  if (p === '/logout') return { status: 204 }
  if (p === '/user') {
    if (!claims) return { status: 401, json: { code: 401, msg: 'Invalid token' } }
    if (req.method === 'PUT' && body.password) await admin.query(`update auth.users set local_password = ${lit(body.password)}, updated_at = now() where id = ${lit(claims.sub)}`)
    return { status: 200, json: publicUser(await userWhere(`id = ${lit(claims.sub)}`)) }
  }
  return { status: 404, json: { msg: 'not found' } }
}

// ---------- storage ----------
const files = new Map()
async function storage(req, url, raw, claims) {
  const p = decodeURIComponent(url.pathname.slice('/storage/v1/object'.length))
  if (req.method === 'POST' && p.startsWith('/sign/')) {
    const key = p.slice('/sign/'.length)
    if (!files.has(key)) return { status: 400, json: { statusCode: '404', error: 'not_found', message: 'Object not found' } }
    return { status: 200, json: { signedURL: `/object/sign/${encodeURI(key)}?token=local` } }
  }
  if (req.method === 'GET') {
    const f = files.get(p.replace(/^\/(sign|public|authenticated)\//, ''))
    if (!f) return { status: 404, json: { message: 'Object not found' } }
    const dl = url.searchParams.get('download')
    return { status: 200, bytes: f.bytes, headers: { 'content-type': f.type, ...(dl !== null ? { 'content-disposition': `attachment; filename="${dl || p.split('/').pop()}"` } : {}) } }
  }
  if (req.method === 'DELETE') {
    const bucket = p.slice(1), names = JSON.parse(raw.toString() || '{}').prefixes ?? []
    for (const n of names) files.delete(`${bucket}/${n}`)
    if (names.length) await rowsAs(claims, `delete from storage.objects where bucket_id = ${lit(bucket)} and name in (${names.map(lit).join(', ')})`)
    return { status: 200, json: names.map(name => ({ name })) }
  }
  const key = p.slice(1), bucket = key.split('/')[0], name = key.slice(bucket.length + 1)
  let bytes = raw, type = req.headers['content-type'] ?? 'application/octet-stream'
  if (type.startsWith('multipart/form-data')) {
    const form = await new Response(raw, { headers: { 'content-type': type } }).formData()
    const file = [...form.values()].find(v => typeof v !== 'string')
    bytes = Buffer.from(await file.arrayBuffer()); type = file.type || 'application/octet-stream'
  }
  await rowsAs(claims, `insert into storage.objects (bucket_id, name, owner, metadata) values (${lit(bucket)}, ${lit(name)}, ${lit(claims?.sub)}, ${lit(JSON.stringify({ size: bytes.length, mimetype: type }))})`)
  files.set(key, { bytes, type })
  return { status: 200, json: { Key: key, Id: crypto.randomUUID() } }
}

// ---------- edge functions: the real ones, except the assistant, which would need the AI service ----------
const env = {
  SUPABASE_URL: `http://127.0.0.1:${PORT}`, SUPABASE_ANON_KEY: 'local', SUPABASE_SERVICE_ROLE_KEY: tokenFor({ id: null, email: null }, 'service_role'),
  RESEND_API_KEY: 'local', BACKUP_RECIPIENT: 'owner@example.test', BACKUP_CRON_SECRET: 'local-cron'
}
async function functions(req, url, body, claims) {
  const name = url.pathname.split('/').pop()
  if (['create-team-member', 'backup-snapshot'].includes(name)) return callFunction(name, env, Object.fromEntries(['authorization', 'x-cron-secret'].filter(h => req.headers[h]).map(h => [h, req.headers[h]])), body)
  const me = claims && (await admin.query(`select role::text, active from public.profiles where id = ${lit(claims.sub)}`)).rows[0]
  if (!me || me.active !== 't') return { status: 401, json: { error: 'unauthorized' } }
  if (name === 'chat-assistant') {
    if (body.confirmed_action) return { status: 200, json: { message: 'Done. The expense is saved.', actions_taken: [{ tool: 'add_expense', summary: 'Added expense: tea' }], pending_action: null } }
    const last = body.messages.at(-1)?.content ?? ''
    if (/expense|delete|set /i.test(last)) return { status: 200, json: { message: 'I can do that. Please confirm.', actions_taken: [], pending_action: { tool: 'add_expense', summary: 'add an expense of LKR 250.00 for tea', args: { description: 'Tea', amount: 250, category: 'Food' } } } }
    const { rows: [{ n }] } = await admin.query('select count(*) as n from public.customers')
    return { status: 200, json: { message: `You have ${n} customers. Four of them have an active project right now.`, actions_taken: [{ tool: 'list_customers', summary: 'Looked up customers' }], pending_action: null } }
  }
  return { status: 404, json: { error: 'unknown function' } }
}

// ---------- server ----------
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS',
  'access-control-allow-headers': 'authorization,apikey,content-type,prefer,accept,accept-profile,content-profile,range,x-client-info,x-upsert,cache-control,x-supabase-api-version,x-retry-count',
  'access-control-expose-headers': 'content-range,content-disposition',
  'access-control-max-age': '600'
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`)
  const send = ({ status, json, bytes, headers = {} }) => {
    const out = bytes ?? (json === undefined ? undefined : Buffer.from(JSON.stringify(json)))
    res.writeHead(status, { ...cors, ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers })
    res.end(req.method === 'HEAD' ? undefined : out)
  }
  if (req.method === 'OPTIONS') return send({ status: 204 })
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks)
  try {
    if (url.pathname === '/__local') { Object.assign(knobs, JSON.parse(raw.toString() || '{}')); return send({ status: 200, json: { ...knobs, emails: outbox.map(m => ({ to: m.to, subject: m.subject, files: m.attachments.map(f => `${f.filename} ${f.content.length}`) })) } }) }
    if (knobs.latency) await new Promise(r => setTimeout(r, knobs.latency))
    if (knobs.fail && url.pathname.startsWith('/rest/') && url.pathname.includes(knobs.fail)) throw apiError(503, 'LOCAL', 'Could not reach the server')
    const claims = claimsOf(req)
    if (url.pathname.startsWith('/storage/v1/object')) return send(await storage(req, url, raw, claims))
    const body = raw.length ? JSON.parse(raw.toString()) : null
    if (url.pathname.startsWith('/rest/v1/')) return send(await rest(req, url, body, claims))
    if (url.pathname.startsWith('/auth/v1/')) return send(await auth(req, url, body, claims))
    if (url.pathname.startsWith('/functions/v1/')) return send(await functions(req, url, body, claims))
    send({ status: 404, json: { message: 'not found' } })
  } catch (err) {
    const status = err.status ?? ({ 42501: 403, 23505: 409, 23503: 409 }[err.code] ?? 400)
    if (process.env.LOCAL_VERBOSE || !err.code) console.error(req.method, url.pathname + url.search, '→', err.code ?? '', err.message, err.where ?? '')
    send({ status, json: { code: err.code ?? 'XX000', message: err.message, details: err.details ?? err.detail ?? null, hint: err.hint ?? null } })
  }
})

// Realtime: says yes to every channel and sends nothing.
const { WebSocketServer } = createRequire(import.meta.url)('ws')
new WebSocketServer({ server, path: '/realtime/v1/websocket' }).on('connection', ws => ws.on('message', m => {
  const msg = JSON.parse(m.toString())
  const [join, ref, topic] = Array.isArray(msg) ? msg : [msg.join_ref, msg.ref, msg.topic]
  const reply = { status: 'ok', response: { postgres_changes: [] } }
  ws.send(JSON.stringify(Array.isArray(msg) ? [join, ref, topic, 'phx_reply', reply] : { topic, event: 'phx_reply', ref, payload: reply }))
}))

server.listen(PORT, '127.0.0.1', () => console.log(`Local backend on http://127.0.0.1:${PORT}`))

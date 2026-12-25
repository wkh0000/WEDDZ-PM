// Is the backup complete, and does it come back? Runs the real backup function on the test data,
// puts its file into an empty database and compares every row.
//   node scripts/local/backup-test.mjs          (local:db, local:seed and local:api first)
import { buildDatabase, dropDatabase } from './build.mjs'
import { Pg } from './pgwire.mjs'
import { PASSWORD, USERS } from './people.mjs'

const API = 'http://127.0.0.1:54340', COPY = 'pm_restore'
const post = async (path, body, headers = {}) => { const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json() } }
const problems = [], check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'BAD '} ${text}`); if (!ok) problems.push(text) }
const tablesOf = async db => (await db.query(`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`)).rows.map(r => r.t)
// By value: 145000.00 and 145000 are the same.
const contents = async (db, t) => JSON.parse((await db.query(`select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as j from public."${t}" x`)).rows[0].j).map(r => JSON.stringify(r)).sort().join('\n')

const live = await new Pg({ database: 'pm' }).connect()
// More rows than Supabase gives at once.
await live.query(`insert into public.expenses (description, category, amount, expense_date) select 'Bus ticket ' || g, 'Travel', 40, date '2025-01-01' + g % 300 from generate_series(1, 1250) g;
  update public.customers set notes = E'It''s "quoted", 50% \\\\ back\\nසිංහල தமிழ் 🎉; drop table x; --' where id = (select id from public.customers order by id limit 1)`)

const signedIn = async who => ({ authorization: `Bearer ${(await post('/auth/v1/token?grant_type=password', { email: USERS[who], password: PASSWORD })).json.access_token}` })
check((await post('/functions/v1/backup-snapshot', { download_only: true })).status === 401, 'signed out: refused')
check((await post('/functions/v1/backup-snapshot', { download_only: true }, await signedIn('member'))).status === 403, 'team member: refused')
check((await post('/functions/v1/backup-snapshot', { download_only: true }, await signedIn('inventory'))).status === 403, 'inventory account: refused')

const { status, json: answer } = await post('/functions/v1/backup-snapshot', { download_only: true, format: 'both' }, await signedIn('admin'))
if (status !== 200) throw new Error(`The backup function answered ${status}: ${answer.error}`)
const sql = Buffer.from(answer.sql_base64, 'base64').toString(), all = await tablesOf(live)
check(!all.some(t => !(t in answer.counts)), `every table is in the backup (${all.length})${all.filter(t => !(t in answer.counts)).map(t => `, missing: ${t}`)}`)
check(answer.counts.expenses > 1000, `more than 1000 rows in a table: ${answer.counts.expenses} expenses`)

const copy = await buildDatabase(COPY)
const same = async () => { const off = []; for (const t of all) if (await contents(live, t) !== await contents(copy, t)) off.push(t); return off }
await copy.query(sql)
let off = await same()
check(!off.length, `restored into an empty database: ${off.length ? 'different in ' + off.join(', ') : 'every row is the same'}`)
await copy.query(sql)
off = await same()
check(!off.length, `restored a second time: ${off.length ? 'different in ' + off.join(', ') : 'nothing doubled'}`)
await copy.query(`set session_replication_role = 'replica'; delete from public.inv_movements; delete from public.tasks where position > 0; delete from public.invoices where status = 'paid'; set session_replication_role = 'origin'`)
await copy.query(sql)
off = await same()
check(!off.length, `lost rows came back: ${off.length ? 'different in ' + off.join(', ') : 'every row is the same'}`)

const mail = await post('/functions/v1/backup-snapshot', {}, { 'x-cron-secret': 'local-cron' })
check(mail.status === 200 && mail.json.sent_to === 'owner@example.test', `the nightly email: ${mail.json.sql_filename ?? mail.json.error}`)
check((await post('/functions/v1/backup-snapshot', {}, { 'x-cron-secret': 'wrong' })).status === 401, 'nightly with a wrong secret: refused')

await live.query(`delete from public.expenses where description like 'Bus ticket %'`)
live.end(); copy.end()
await dropDatabase(COPY)
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nThe backup is complete and comes back.')
process.exit(problems.length ? 1 : 0)

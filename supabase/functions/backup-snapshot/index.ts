// supabase/functions/backup-snapshot/index.ts
//
// Captures a full snapshot of every business table — in JSON and SQL formats —
// and emails it to the configured recipient via Resend. Two callers:
//   1. pg_cron — daily at 03:00 Asia/Colombo. Uses a shared secret to
//      authenticate so anonymous internet POSTs can't trigger backups.
//   2. /admin/backups page (authenticated super_admin via JWT). For
//      on-demand pulls — the UI lets the user choose JSON, SQL, or both.
//
// Output formats:
//   • SQL — `weddz-pm-backup-<ts>.sql` — INSERT statements wrapped in a
//     transaction. Restore is one psql command, and it can be repeated.
//     **Default for emails — it's smaller AND more useful for recovery
//     than JSON.**
//   • JSON — `weddz-pm-backup-<ts>.json` — pretty-printed dump of every
//     row, easy to diff and inspect manually.
//
// Body fields:
//   • format: 'json' | 'sql' | 'both' — default 'sql' (emails) / per UI (downloads)
//   • download_only: true — return content as base64 instead of emailing
//   • email_to: override BACKUP_RECIPIENT for one-off sends
//
// Storage bucket files are NOT included — Supabase has its own backup
// for storage and the Resend attachment limit is 40 MB.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Every table with business data. A new table has to be added here, or it is missing from the backup:
// scripts/local/backup-test.mjs compares this list with the database and restores a copy to prove it works.
const TABLES = [
  'profiles', 'org_counters',
  'customers', 'projects', 'project_updates',
  'project_phases', 'phase_deliverables', 'project_documents',
  'invoices', 'invoice_items', 'expenses',
  'employees', 'salaries', 'salary_advances',
  'task_columns', 'task_labels', 'tasks', 'task_label_assignments', 'task_assignees',
  'task_checklist_items', 'task_comments', 'task_attachments', 'task_activity',
  'inv_clients', 'inv_products', 'inv_locations', 'inv_deployments', 'inv_documents', 'inv_document_versions',
  'inv_serials', 'inv_movements', 'inv_movement_serials', 'inv_payments', 'inv_doc_counters', 'inv_count_sheets'
]

// Tables without an `id`. Reading page by page needs a fixed order.
const KEYS: Record<string, string[]> = {
  task_label_assignments: ['task_id', 'label_id'], task_assignees: ['task_id', 'profile_id'],
  inv_movement_serials: ['movement_id', 'serial_id'], inv_doc_counters: ['client_id', 'type']
}

// Lists that are Postgres arrays. All other lists are jsonb.
const ARRAYS: Record<string, string> = {
  'inv_deployments.site_ids': 'uuid[]', 'inv_documents.site_ids': 'uuid[]', 'inv_documents.replaces_ids': 'uuid[]', 'inv_documents.source_dn_ids': 'uuid[]'
}

type Format = 'json' | 'sql' | 'both'

/** Encode a JS value as a PostgreSQL literal for an INSERT VALUES clause. */
function toSqlLiteral(v: unknown, arrayType?: string): string {
  if (v === null || v === undefined) return 'NULL'
  if (arrayType && Array.isArray(v)) return `ARRAY[${v.map(x => toSqlLiteral(x)).join(', ')}]::${arrayType}`
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
  if (typeof v === 'bigint') return v.toString()
  if (Array.isArray(v) || typeof v === 'object') {
    // JSON / JSONB column — Supabase returns these as parsed objects.
    const j = JSON.stringify(v).replace(/'/g, "''")
    return `'${j}'::jsonb`
  }
  // string / timestamptz / uuid / date — single-quote literal with PG escaping.
  const escaped = String(v).replace(/'/g, "''")
  return `'${escaped}'`
}

function toSqlDump(snapshot: { generated_at: string; triggered_by: string; tables: Record<string, any[]> }): string {
  const lines: string[] = []
  lines.push('-- ============================================================')
  lines.push('-- WEDDZ PM — SQL backup')
  lines.push(`-- Generated: ${snapshot.generated_at}`)
  lines.push(`-- Triggered by: ${snapshot.triggered_by}`)
  lines.push('--')
  lines.push('-- Restore: run all migrations in the database, then this whole file')
  lines.push('-- (psql -f, or paste it into the SQL editor). Rows that are there already')
  lines.push('-- stay as they are, so it can also bring back only what was lost.')
  lines.push('-- Not in here: sign-ins and uploaded files. Supabase keeps those.')
  lines.push('-- ============================================================')
  lines.push('')
  lines.push('BEGIN;')
  lines.push('-- No triggers and no foreign key checks while the rows go in: the stock')
  lines.push('-- rules would otherwise check every old movement again.')
  lines.push("SET LOCAL session_replication_role = 'replica';")
  lines.push('')
  for (const t of TABLES) {
    const rows = snapshot.tables[t] ?? []
    if (rows.length === 0) {
      lines.push(`-- ${t}: empty`)
      lines.push('')
      continue
    }
    const cols = Object.keys(rows[0])
    const colList = cols.map(c => `"${c}"`).join(', ')
    // The migrations make the row with the last invoice number, so that one is brought up to date.
    const again = t === 'org_counters' ? 'ON CONFLICT (id) DO UPDATE SET invoice_seq = greatest(org_counters.invoice_seq, excluded.invoice_seq), updated_at = excluded.updated_at' : 'ON CONFLICT DO NOTHING'
    lines.push(`-- ${t}: ${rows.length} row${rows.length === 1 ? '' : 's'}`)
    for (const row of rows) {
      const vals = cols.map(c => toSqlLiteral((row as any)[c], ARRAYS[`${t}.${c}`])).join(', ')
      lines.push(`INSERT INTO public."${t}" (${colList}) VALUES (${vals}) ${again};`)
    }
    lines.push('')
  }
  lines.push('COMMIT;')
  return lines.join('\n')
}

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)))

/** Supabase gives at most 1000 rows at a time and does not say that there were more. */
async function readAll(db: any, table: string): Promise<any[]> {
  const rows: any[] = []
  for (;;) {
    let q = db.from(table).select('*')
    for (const k of KEYS[table] ?? ['id']) q = q.order(k)
    const { data, error } = await q.range(rows.length, rows.length + 999)
    if (error) throw new Error(`Failed reading ${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST')   return json({ error: 'method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anonKey     = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const resendKey   = Deno.env.get('RESEND_API_KEY')
  const recipient   = Deno.env.get('BACKUP_RECIPIENT')
  const sender      = Deno.env.get('BACKUP_SENDER') ?? 'WEDDZ PM <onboarding@resend.dev>'
  const cronSecret  = Deno.env.get('BACKUP_CRON_SECRET')

  if (!resendKey || !recipient) return json({ error: 'Resend not configured' }, 500)

  // ----- Authentication: either JWT super_admin, OR cron secret -----
  let triggeredBy: string
  let recipientOverride: string | null = null
  let downloadOnly = false
  // Default to SQL-only — smaller attachment AND directly restorable via
  // `psql -f file.sql`. The /admin/backups UI overrides via body.format.
  let format: Format = 'sql'
  const cronHeader = req.headers.get('x-cron-secret')

  if (cronHeader && cronSecret && cronHeader === cronSecret) {
    triggeredBy = 'pg_cron (scheduled)'
    // Cron emails the SQL backup by default. JSON is available on demand
    // from the Backups page if anyone wants the inspectable dump.
  } else {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'unauthorized' }, 401)
    const sb = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: userData, error: userErr } = await sb.auth.getUser()
    if (userErr || !userData?.user) return json({ error: 'unauthorized' }, 401)
    const { data: profile } = await sb.from('profiles').select('role,full_name,email,active').eq('id', userData.user.id).single()
    if (!profile?.active || profile.role !== 'super_admin') return json({ error: 'forbidden' }, 403)
    triggeredBy = `${profile.full_name ?? profile.email} (manual)`

    let body: any = {}
    try { body = await req.json() } catch {}
    if (body.email_to && typeof body.email_to === 'string') recipientOverride = body.email_to
    if (body.download_only === true) downloadOnly = true
    if (body.format === 'json' || body.format === 'sql' || body.format === 'both') format = body.format
  }

  // ----- Capture snapshot using service role (bypasses RLS) -----
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const snapshot: any = {
    schema: 'weddz-pm-backup-v1',
    generated_at: new Date().toISOString(),
    triggered_by: triggeredBy,
    counts: {} as Record<string, number>,
    tables: {} as Record<string, any[]>
  }

  try {
    for (const t of TABLES) {
      snapshot.tables[t] = await readAll(admin, t)
      snapshot.counts[t] = snapshot.tables[t].length
    }
  } catch (err) {
    // Rather no backup than one with a hole in it that nobody notices.
    return json({ error: (err as Error).message }, 500)
  }

  const stem = `weddz-pm-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`
  const jsonFilename = `${stem}.json`
  const sqlFilename  = `${stem}.sql`
  const wantJson = format === 'json' || format === 'both'
  const wantSql  = format === 'sql'  || format === 'both'

  const jsonText = wantJson ? JSON.stringify(snapshot, null, 2) : ''
  const sqlText  = wantSql  ? toSqlDump(snapshot) : ''

  // If download_only (manual UI trigger asking for a direct file), return as base64
  if (downloadOnly) {
    return json({
      format,
      filename: jsonFilename,                              // legacy field, JSON name
      sql_filename: sqlFilename,
      counts: snapshot.counts,
      snapshot_size_bytes: jsonText.length,
      sql_size_bytes: sqlText.length,
      content_base64: wantJson ? b64(jsonText) : '',
      sql_base64:     wantSql  ? b64(sqlText)  : ''
    })
  }

  // ----- Send via Resend -----
  const totalRows = Object.values(snapshot.counts as Record<string, number>).reduce((s, n) => s + n, 0)
  const sizes: string[] = []
  if (wantJson) sizes.push(`JSON ${(jsonText.length / 1024).toFixed(1)} KB`)
  if (wantSql)  sizes.push(`SQL ${(sqlText.length / 1024).toFixed(1)} KB`)
  const sizeStr = sizes.join(' · ')

  const attachments: Array<{ filename: string; content: string }> = []
  if (wantJson) attachments.push({ filename: jsonFilename, content: b64(jsonText) })
  if (wantSql)  attachments.push({ filename: sqlFilename,  content: b64(sqlText)  })

  const formatLabel = format === 'both' ? 'JSON + SQL' : format.toUpperCase()
  const restoreHint = wantSql
    ? `To put it back: run all migrations, then this <code>.sql</code> file with <code>psql</code> or in the SQL editor.`
    : `Restore by replaying inserts in dependency order.`

  const html = `
    <h2 style="font-family:system-ui;color:#111">WEDDZ PM — Daily Backup</h2>
    <p style="font-family:system-ui;color:#444">Generated <strong>${snapshot.generated_at}</strong> by <strong>${triggeredBy}</strong>.</p>
    <p style="font-family:system-ui;color:#444">Total rows: <strong>${totalRows.toLocaleString()}</strong> · ${sizeStr}</p>
    <h3 style="font-family:system-ui;color:#111">Row counts</h3>
    <table style="font-family:system-ui;font-size:13px;border-collapse:collapse">
      <thead><tr><th align="left" style="padding:4px 12px;border-bottom:1px solid #ddd">Table</th><th align="right" style="padding:4px 12px;border-bottom:1px solid #ddd">Rows</th></tr></thead>
      <tbody>${Object.entries(snapshot.counts).map(([t, n]) => `<tr><td style="padding:4px 12px;border-bottom:1px solid #f1f1f1">${t}</td><td align="right" style="padding:4px 12px;border-bottom:1px solid #f1f1f1">${n}</td></tr>`).join('')}</tbody>
    </table>
    <p style="font-family:system-ui;color:#666;font-size:12px;margin-top:24px">Format: <strong>${formatLabel}</strong>. ${restoreHint}</p>
  `

  const emailRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: sender,
      to: [recipientOverride ?? recipient],
      subject: `WEDDZ PM backup — ${snapshot.generated_at.slice(0, 10)} (${totalRows} rows · ${formatLabel})`,
      html,
      attachments
    })
  })
  const emailBody = await emailRes.text()
  if (!emailRes.ok) return json({ error: `Resend ${emailRes.status}: ${emailBody}` }, 502)
  const { id: email_id } = JSON.parse(emailBody)
  return json({
    ok: true,
    sent_to: recipientOverride ?? recipient,
    email_id,
    format,
    filename: jsonFilename,
    sql_filename: sqlFilename,
    counts: snapshot.counts,
    snapshot_size_bytes: jsonText.length,
    sql_size_bytes: sqlText.length
  })
})

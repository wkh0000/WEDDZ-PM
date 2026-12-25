// Empties the local test database, runs every migration and fills it with invented data.
// Everything here is made up: names, companies, phone numbers, amounts.
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { Pg, lit } from './pgwire.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
/** Test sign-ins for the local backend only. */
export const PASSWORD = 'local-only-1234'
export const USERS = { admin: 'nimal@example.test', member: 'ruwan@example.test', inventory: 'stores@example.test' }

const today = new Date(); today.setHours(12, 0, 0, 0)
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d) }
const at = (n, h = 9, m = 0) => { const d = new Date(today); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d.toISOString() }
const monthsAgo = (n, dom = 1) => { const d = new Date(today.getFullYear(), today.getMonth() - n, dom, 12); return d }
let s = 20261226
const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
const pick = a => a[Math.floor(rnd() * a.length)]
const between = (a, b, step = 1) => Math.round((a + rnd() * (b - a)) / step) * step
const slug = x => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)

const boss = await new Pg({ database: 'postgres' }).connect()
await boss.query('drop database if exists pm with (force)')
await boss.query('create database pm')
boss.end()

const db = await new Pg().connect()
const run = sql => db.query(sql)
const insert = async (table, rows) => {
  if (!rows.length) return []
  const cols = [...new Set(rows.flatMap(Object.keys))]
  const val = v => v === null || v === undefined ? 'null' : typeof v === 'object' && !Array.isArray(v) ? `${lit(JSON.stringify(v))}::jsonb` : Array.isArray(v) ? (v.length && typeof v[0] === 'object' ? `${lit(JSON.stringify(v))}::jsonb` : v.json ? `'[]'::jsonb` : `array[${v.map(lit).join(',')}]::uuid[]`) : lit(v)
  return (await run(`insert into ${table} (${cols.join(', ')}) values ${rows.map(r => `(${cols.map(c => val(r[c])).join(', ')})`).join(', ')} returning *`)).rows
}

await run(readFileSync(join(here, 'stubs.sql'), 'utf8'))
for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) {
  if (f.startsWith('004_')) continue // scheduled backup: needs pg_cron
  await run(readFileSync(join(root, 'supabase/migrations', f), 'utf8'))
}

// ---------- people who sign in ----------
const users = await insert('auth.users', [
  { email: USERS.admin,        local_password: PASSWORD, raw_user_meta_data: { full_name: 'Nimal Perera' },     created_at: at(-420) },
  { email: 'kavindi@example.test', local_password: PASSWORD, raw_user_meta_data: { full_name: 'Kavindi Silva' }, created_at: at(-400) },
  { email: USERS.member,       local_password: PASSWORD, raw_user_meta_data: { full_name: 'Ruwan Jayasuriya' }, created_at: at(-210) },
  { email: USERS.inventory,    local_password: PASSWORD, raw_user_meta_data: { full_name: 'Dilshan Fernando' }, created_at: at(-50) },
  { email: 'former@example.test', local_password: PASSWORD, raw_user_meta_data: { full_name: 'Sanduni Wijesekara' }, created_at: at(-380) }
])
const [nimal, kavindi, ruwan, dilshan, sanduni] = users.map(u => u.id)
await run(`update public.profiles set role = 'super_admin' where id = ${lit(kavindi)};
           update public.profiles set role = 'inventory' where id = ${lit(dilshan)};
           update public.profiles set active = false where id = ${lit(sanduni)};
           update public.profiles p set created_at = u.created_at from auth.users u where u.id = p.id`)

// ---------- customers ----------
const customers = await insert('public.customers', [
  { name: 'Asanka Ratnayake', company: 'Lakeview Stores Group', email: 'accounts@lakeview.example', phone: '+94 77 000 1101', address: 'No. 14, Lake Round, Kandy', notes: 'Prefers a call before every delivery. Pays by cheque on the 25th.' },
  { name: 'Dr. Ishara Gunasekara', company: 'Hillside Dental Clinic', email: 'front@hillside.example', phone: '+94 81 000 2202', address: 'No. 8, Peradeniya Road, Kandy' },
  { name: 'Mr. Farook Nazeer', company: 'Nazeer & Sons Hardware', email: null, phone: '+94 77 000 3303', address: 'Main Street, Matale' },
  { name: 'Tharushi Bandara', company: 'Bandara Tea Rooms', email: 'tharushi@tearooms.example', phone: '+94 71 000 4404', address: 'Station Road, Nuwara Eliya', notes: 'Three branches. Wants one login for each.' },
  { name: 'Suresh Kumar', company: 'Central Highlands Cooperative Agricultural Producers’ Society Ltd', email: 'secretary@chcaps.example', phone: '+94 66 000 5505', address: 'Cooperative Building, 2nd Floor, Trincomalee Street, Dambulla' },
  { name: 'Mrs. Chandrani Alwis', company: null, email: 'chandrani@mail.example', phone: '+94 76 000 6606' },
  { name: 'Praveen Mendis', company: 'Mendis Motors', email: 'service@mendismotors.example', phone: '+94 77 000 7707', address: 'Colombo Road, Kurunegala' },
  { name: 'Amaya Dissanayake', company: 'Little Steps Preschool', email: 'hello@littlesteps.example', phone: null, address: 'Katugastota' },
  { name: 'Rohan de Mel', company: 'De Mel Lanka Travels', email: 'rohan@demeltravels.example', phone: '+94 77 000 9909', address: 'Galle Face, Colombo 03' },
  { name: 'WEDDZ IT', company: 'In-house', email: null, phone: null }
].map((c, i) => ({ ...c, slug: slug(c.name), created_by: nimal, created_at: at(-400 + i * 38, 10) })))
const C = Object.fromEntries(['lake', 'dental', 'nazeer', 'tea', 'coop', 'chandrani', 'motors', 'steps', 'travel', 'inhouse'].map((k, i) => [k, customers[i].id]))

// ---------- projects ----------
const projects = await insert('public.projects', [
  { name: 'Lakeview store system', customer_id: C.lake, status: 'active', budget: 1850000, start_date: day(-120), end_date: day(75), description: 'Point of sale and stock for the main store and nine branches.\nHardware is delivered branch by branch, as each one goes live.' },
  { name: 'Clinic appointments', customer_id: C.dental, status: 'active', budget: 480000, start_date: day(-64), end_date: day(21), description: 'Online booking, reminders by SMS and a waiting-room screen.' },
  { name: 'Tea Rooms ordering tablet', customer_id: C.tea, status: 'active', budget: 320000, start_date: day(-30), end_date: day(48) },
  { name: 'Cooperative member register and share certificates', customer_id: C.coop, status: 'planning', budget: 950000, start_date: day(12), end_date: day(160) },
  { name: 'Service reminders', customer_id: C.motors, status: 'on_hold', budget: 140000, start_date: day(-90), end_date: null, description: 'Waiting for the vehicle list.' },
  { name: 'Hardware shop website', customer_id: C.nazeer, status: 'completed', budget: 165000, start_date: day(-260), end_date: day(-170) },
  { name: 'Preschool site and payments', customer_id: C.steps, status: 'completed', budget: 95000, start_date: day(-330), end_date: day(-280) },
  { name: 'Travel booking portal', customer_id: C.travel, status: 'cancelled', budget: 1200000, start_date: day(-200), end_date: day(-150) },
  { name: 'WEDDZ PM', customer_id: null, status: 'active', budget: 0, start_date: day(-400), end_date: null, description: 'This tool.' }
].map((p, i) => ({ ...p, slug: slug(p.name), created_by: nimal, created_at: at(-400 + i * 40), updated_at: at(-i * 3) })))
const P = Object.fromEntries(['lake', 'dental', 'tea', 'coop', 'motors', 'nazeer', 'steps', 'travel', 'pm'].map((k, i) => [k, projects[i].id]))
await insert('public.project_updates', [
  [P.lake, ruwan, -2, 'Branch 4 is live. The cashier found the return screen without help.\nBranch 5 needs a second power point before we can install.'],
  [P.lake, nimal, -9, 'Agreed with Asanka: three branches in January, the rest after the April holidays.'],
  [P.lake, kavindi, -26, 'Stock import finished: 2,418 items, 37 without a barcode.'],
  [P.dental, ruwan, -4, 'Reminders go out at 6 pm the day before. Waiting for the SMS sender name to be approved.']
].map(([project_id, created_by, d, body]) => ({ project_id, created_by, body, created_at: at(d, 16, 20) })))

// ---------- invoices ----------
let no = 0
const invoiceRows = [], itemRows = []
const invoice = (customer_id, project_id, status, issued, due, lines, extra = {}) => {
  const subtotal = lines.reduce((t, [, q, u]) => t + q * u, 0), tax_rate = extra.tax ?? 0
  const tax_amount = +(subtotal * tax_rate / 100).toFixed(2)
  const n = `INV-${String(++no).padStart(4, '0')}`
  invoiceRows.push({ invoice_no: n, customer_id, project_id, status, issue_date: day(issued), due_date: due === null ? null : day(due), subtotal, tax_rate, tax_amount, total: subtotal + tax_amount, notes: extra.notes ?? null, paid_at: status === 'paid' && !extra.undated ? at(extra.paid ?? issued + 6, 11) : null, created_by: nimal, created_at: at(issued, 9, no) })
  lines.forEach(([description, quantity, unit_price], position) => itemRows.push({ n, description, quantity, unit_price, amount: quantity * unit_price, position }))
}
invoice(C.steps, P.steps, 'paid', -325, -311, [['Website, first half', 1, 47500]])
invoice(C.steps, P.steps, 'paid', -281, -267, [['Website, second half', 1, 47500]], { undated: true })
invoice(C.nazeer, P.nazeer, 'paid', -255, -241, [['Hardware shop website, advance', 1, 82500]])
invoice(C.travel, P.travel, 'paid', -198, -184, [['Discovery and screens', 1, 180000]])
invoice(C.nazeer, P.nazeer, 'paid', -168, -154, [['Hardware shop website, balance', 1, 82500], ['Photography, half a day', 1, 18000]])
invoice(C.travel, P.travel, 'cancelled', -152, -138, [['Portal, first milestone', 1, 360000]], { notes: 'Project stopped by the customer.' })
invoice(C.lake, P.lake, 'paid', -118, -104, [['Store system, 40% advance', 1, 740000]], { paid: -101 })
invoice(C.motors, P.motors, 'paid', -88, -74, [['Service reminders, advance', 1, 56000]])
invoice(C.dental, P.dental, 'paid', -62, -48, [['Clinic appointments, 50% advance', 1, 240000]], { paid: -50 })
invoice(C.chandrani, null, 'paid', -47, -40, [['Laptop repair', 1, 12500], ['Data recovery', 1, 9000]])
invoice(C.tea, P.tea, 'paid', -28, -14, [['Ordering tablet, advance', 1, 128000]], { paid: -20 })
invoice(C.steps, null, 'overdue', -58, -44, [['Yearly hosting', 1, 24000], ['Domain renewal', 1, 6500]], { notes: 'Reminded on the phone twice.' })
invoice(C.motors, P.motors, 'sent', -33, -12, [['Service reminders, second part', 1, 42000]])
invoice(C.dental, P.dental, 'sent', -6, 8, [['SMS credits', 5000, 1.85], ['Waiting-room screen, 43 inch', 1, 96500], ['Wall mount and fitting', 1, 14500]], { tax: 2.5 })
invoice(C.coop, P.coop, 'draft', -1, 20, [['Member register, 30% advance', 1, 285000]])
invoice(C.lake, null, 'paid', -19, -5, [['Support, November', 1, 45000]], { paid: -8 })
invoice(C.nazeer, null, 'sent', -3, 4, [['Yearly hosting', 1, 24000]])
invoice(C.lake, null, 'paid', -4, 10, [['Support, December', 1, 45000]], { paid: -2 })
const inv = await insert('public.invoices', invoiceRows)
const byNo = Object.fromEntries(inv.map(i => [i.invoice_no, i.id]))
await insert('public.invoice_items', itemRows.map(({ n, ...r }) => ({ invoice_id: byNo[n], ...r })))
await run(`update public.org_counters set invoice_seq = ${no}`)

// ---------- employees, salaries, advances ----------
const employees = await insert('public.employees', [
  { full_name: 'Ruwan Jayasuriya', role: 'Software engineer', employment_type: 'full_time', base_salary: 145000, joined_on: day(-640), email: 'ruwan@example.test', phone: '+94 77 000 1212' },
  { full_name: 'Dilshan Fernando', role: 'Stores and field technician', employment_type: 'full_time', base_salary: 85000, joined_on: day(-300), phone: '+94 77 000 1313' },
  { full_name: 'Hasini Weerasinghe', role: 'Designer', employment_type: 'part_time', base_salary: 60000, joined_on: day(-190), email: 'hasini@example.test' },
  { full_name: 'Sanduni Wijesekara', role: 'Support', employment_type: 'contract', base_salary: 70000, joined_on: day(-500), active: false, notes: 'Left at the end of August.' }
].map((e, i) => ({ ...e, active: e.active ?? true, slug: slug(e.full_name), created_by: nimal, created_at: at(-600 + i * 90) })))
await run(`update public.profiles set employee_id = ${lit(employees[0].id)} where id = ${lit(ruwan)}`)
const salaries = [], expenses = []
for (let m = 10; m >= 1; m--) {
  const d = monthsAgo(m), last = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)
  for (const e of employees) {
    if (new Date(e.joined_on) > last || (e.full_name.startsWith('Sanduni') && m < 4)) continue
    const bonus = m === 8 && e.role !== 'Support' ? 20000 : 0, deductions = e.full_name.startsWith('Dilshan') && m === 2 ? 15000 : 0
    salaries.push({ employee_id: e.id, period_year: d.getFullYear(), period_month: d.getMonth() + 1, amount: e.base_salary, bonus, deductions, net_amount: Number(e.base_salary) + bonus - deductions, status: 'paid', paid_on: iso(last), created_by: nimal, _name: e.full_name })
  }
}
for (const e of employees.slice(0, 3)) salaries.push({ employee_id: e.id, period_year: today.getFullYear(), period_month: today.getMonth() + 1, amount: e.base_salary, bonus: 0, deductions: 0, net_amount: e.base_salary, status: 'pending', paid_on: null, created_by: nimal, _name: e.full_name })
const names = salaries.map(x => x._name)
const saved = await insert('public.salaries', salaries.map(({ _name, ...r }) => r))
saved.forEach((x, i) => { if (x.status === 'paid') expenses.push({ category: 'Salary', description: `Salary — ${names[i]} — ${x.period_year}-${String(x.period_month).padStart(2, '0')}`, amount: x.net_amount, expense_date: x.paid_on, salary_id: x.id }) })

// ---------- expenses ----------
const usual = [
  ['Software', 'Hosting and database', 11800, 14600, 1], ['Software', 'Design tool subscription', 4700, 4900, 1], ['Office', 'Office rent', 45000, 45000, 1],
  ['Office', 'Electricity', 6200, 11400, 0.95], ['Office', 'Internet', 5890, 5890, 1], ['Travel', 'Fuel, site visits', 4200, 13800, 0.9],
  ['Food', 'Lunch for the team', 1800, 6400, 0.85], ['Food', 'Tea and milk', 450, 1600, 0.8], ['Marketing', 'Facebook ads', 5000, 18000, 0.35],
  ['Other', 'Printing and couriers', 650, 3900, 0.6], ['Subcontractor', 'Electrician, branch wiring', 9000, 26000, 0.25]
]
for (let m = 11; m >= 0; m--) for (const [category, description, lo, hi, chance] of usual) {
  if (rnd() > chance) continue
  const d = monthsAgo(m, between(2, m === 0 ? Math.max(2, today.getDate()) : 27))
  if (d > today) continue
  expenses.push({ category, description, amount: between(lo, hi, 10), expense_date: iso(d), project_id: category === 'Subcontractor' || (category === 'Travel' && rnd() > 0.5) ? P.lake : null })
}
expenses.push(
  { category: 'Hardware', description: 'POS terminals, 6 units', amount: 498000, expense_date: day(-96), project_id: P.lake, notes: 'Paid by bank transfer, two deliveries.' },
  { category: 'Hardware', description: 'Receipt printers and scanners', amount: 187400, expense_date: day(-71), project_id: P.lake },
  { category: 'Hardware', description: 'Tablet for the tea rooms, with a stand that screws to the counter', amount: 64900, expense_date: day(-18), project_id: P.tea },
  { category: 'Software', description: 'SMS gateway top-up', amount: 7500, expense_date: day(-7), project_id: P.dental },
  { category: 'Hardware', description: 'Waiting-room screen', amount: 81200, expense_date: day(-5), project_id: P.dental }
)
await insert('public.expenses', expenses.map(e => ({ salary_id: null, project_id: null, notes: null, ...e, created_by: nimal, created_at: `${e.expense_date}T06:00:00Z` })))

// ---------- boards ----------
const labelSets = {}
for (const [p, names] of [[P.lake, ['To do', 'Doing', 'Waiting for the customer', 'Done']], [P.dental, ['To do', 'Doing', 'Review', 'Done']], [P.pm, ['Ideas', 'Next', 'Doing', 'Done']]]) {
  const cols = await insert('public.task_columns', names.map((name, position) => ({ project_id: p, name, position, created_by: nimal })))
  labelSets[p] = { cols, labels: await insert('public.task_labels', [['Bug', '#D92D3A'], ['Hardware', '#2B6CE0'], ['Training', '#0E8A5F'], ['Paperwork', '#B7791F']].map(([name, color]) => ({ project_id: p, name, color }))) }
}
const T = [
  // project, column, title, priority, due, assignees, labels, done?, extra
  [P.lake, 0, 'Second power point for branch 5', 'high', 3, [dilshan], [1]],
  [P.lake, 0, 'Print barcode labels for the 37 items without one', 'medium', 6, [dilshan, ruwan], [1]],
  [P.lake, 0, 'Quote for a spare terminal', 'low', null, [], [3]],
  [P.lake, 0, 'Write the one-page guide for cashiers in Sinhala and English, with pictures of the return screen', 'medium', 14, [kavindi], [2]],
  [P.lake, 1, 'Import opening stock, branch 5', 'high', 1, [ruwan], []],
  [P.lake, 1, 'End-of-day report shows yesterday until 5:30 am', 'urgent', -2, [ruwan], [0]],
  [P.lake, 2, 'Signed agreement for the April branches', 'medium', -5, [nimal], [3]],
  [P.lake, 2, 'Photos of the counter in branch 6', 'low', 9, [], []],
  [P.lake, 3, 'Install branch 4', 'high', -3, [dilshan, ruwan], [1], -3],
  [P.lake, 3, 'Train the branch 4 cashiers', 'medium', -2, [kavindi], [2], -2],
  [P.lake, 3, 'Stock import', 'high', -26, [ruwan], [], -26],
  [P.lake, 3, 'Old test till, no longer needed', 'low', null, [], [], -60, { archived: true }],
  [P.dental, 0, 'Holiday calendar for next year', 'low', 11, [kavindi], []],
  [P.dental, 0, 'Reminder text in Tamil', 'medium', 4, [], [2]],
  [P.dental, 1, 'Sender name for the SMS gateway', 'high', 0, [ruwan], [3]],
  [P.dental, 2, 'Waiting-room screen turns off after an hour', 'urgent', 1, [ruwan, dilshan], [0, 1]],
  [P.dental, 3, 'Booking page', 'high', -14, [ruwan], [], -15],
  [P.pm, 0, 'Export the board as a PDF', 'low', null, [], []],
  [P.pm, 1, 'Dark and light theme', 'medium', 20, [kavindi], []],
  [P.pm, 2, 'Faster invoices page', 'medium', 5, [ruwan], [0]]
]
const place = {}
for (const [p, c, title, priority, due, who, tags, done, extra = {}] of T) {
  const { cols, labels } = labelSets[p], key = `${p}${c}`
  const [t] = await insert('public.tasks', [{ project_id: p, column_id: cols[c].id, title, priority, due_date: due === null ? null : day(due), assignee_id: who[0] ?? null, position: (place[key] = (place[key] ?? -1) + 1), completed_at: done === undefined ? null : at(done, 15), archived_at: extra.archived ? at(-30) : null, created_by: nimal, created_at: at(-40), description: title.startsWith('End-of-day') ? 'The report uses the wrong time zone: it changes day at 5:30 am instead of midnight.' : null }])
  if (who.length) await insert('public.task_assignees', who.map(profile_id => ({ task_id: t.id, profile_id })))
  if (tags.length) await insert('public.task_label_assignments', tags.map(i => ({ task_id: t.id, label_id: labels[i].id })))
  await insert('public.task_activity', [{ task_id: t.id, actor_id: nimal, kind: 'created', payload: { title }, created_at: at(-40) }])
  if (title.startsWith('End-of-day')) {
    await insert('public.task_comments', [
      { task_id: t.id, author_id: nimal, body: 'Asanka noticed it on the first morning. Please look before branch 5.', created_at: at(-2, 9, 12) },
      { task_id: t.id, author_id: ruwan, body: 'Found it. The date is taken from the server.', created_at: at(-1, 17, 40) }])
    await insert('public.task_activity', [{ task_id: t.id, actor_id: ruwan, kind: 'commented', payload: { snippet: 'Found it. The date is taken from the server.' }, created_at: at(-1, 17, 40) }])
  }
  if (title.startsWith('Import opening')) await insert('public.task_checklist_items', ['Get the list from the branch', 'Check units', 'Import', 'Compare ten items on the shelf'].map((body, position) => ({ task_id: t.id, body, position, done: position < 2 })))
  if (title.startsWith('Install branch')) await insert('public.task_checklist_items', ['Terminal', 'Printer', 'Scanner'].map((body, position) => ({ task_id: t.id, body, position, done: true })))
}

// ---------- phases and documents ----------
const phases = await insert('public.project_phases', [
  { project_id: P.lake, position: 0, name: 'Main store', status: 'completed', start_date: day(-120), end_date: day(-70), amount: 740000, description: 'Everything the main store needs to sell on the new system.' },
  { project_id: P.lake, position: 1, name: 'Branches 2 to 6', status: 'in_progress', start_date: day(-69), end_date: day(30), amount: 610000 },
  { project_id: P.lake, position: 2, name: 'Branches 7 to 10', status: 'not_started', start_date: day(31), end_date: day(75), amount: 500000, notes: 'After the April holidays.' }
].map(p => ({ ...p, created_by: nimal })))
await insert('public.phase_deliverables', [
  [0, 'Stock imported and counted', true, 'Ten random items match the shelf'], [0, 'Two tills selling', true], [0, 'Owner can read the daily report on the phone', true],
  [1, 'Branch 2', true], [1, 'Branch 3', true], [1, 'Branch 4', true], [1, 'Branch 5', false, 'First full day without a call to us'], [1, 'Branch 6', false],
  [2, 'Branches 7 and 8', false], [2, 'Branches 9 and 10', false]
].map(([i, body, done, verification], position) => ({ phase_id: phases[i].id, position, body, done, verification: verification ?? null })))
await insert('public.project_documents', [
  { project_id: P.lake, kind: 'agreement', title: 'Project agreement', version: 'v2', doc_date: day(-121), amount: 1850000, external_url: 'https://example.test/agreement' },
  { project_id: P.lake, kind: 'quotation', title: 'Quotation, ten stores', version: 'R1', doc_date: day(-130), amount: 1850000, external_url: 'https://example.test/quotation', description: 'Main store and nine branches. Hardware is billed as delivered.' },
  { project_id: P.lake, kind: 'requirement', title: 'What the cashiers asked for', doc_date: day(-112), external_url: 'https://example.test/notes', notes: 'From the visit to the main store.' },
  { project_id: P.dental, kind: 'proposal', title: 'Clinic appointments', version: 'v1', doc_date: day(-70), amount: 480000, external_url: 'https://example.test/clinic' }
].map(d => ({ ...d, created_by: nimal })))

// ---------- salary advances and everything in stock: through the app's own database functions ----------
const asUser = who => run(`select set_config('request.jwt.claims', ${lit(who ? JSON.stringify({ sub: who, role: 'authenticated' }) : '')}, false)`)
await asUser(nimal)
await run(`select public.give_salary_advance(${lit(employees[1].id)}, 20000, ${lit(day(-11))}, 'School books')`)

const [client] = await insert('public.inv_clients', [{ customer_id: C.lake, project_id: P.lake, doc_ref: '2026-041', quotation_no: 'WIT-Q-2026-041-R1', contact_name: 'Mr. Asanka Ratnayake', company: 'Lakeview Stores Group', mobile: '+94 77 000 1101', project_title: 'Store Management System', notes: 'Call before every delivery.' }])
const none = Object.assign([], { json: true })
const products = await insert('public.inv_products', [
  { sku: 'SW-STORE', name: 'Store Management System — branch software', invoice_detail: 'Licence, setup, data loading and staff training', category: 'Software', price: 145000, kind: 'software', is_stock: false },
  { sku: 'POS-I5', name: 'POS terminal — all-in-one, Intel Core i5', dn_name: 'POS terminal', dn_detail: 'All-in-one counter terminal', category: 'POS hardware', brand_model: 'All-in-one, i5', price: 118000, track_serials: true, warranty_months: 12, warranty_label: 'warranty', low_stock_threshold: 2 },
  { sku: 'SCN-2D', name: 'Desktop barcode scanner — hands-free', category: 'POS hardware', brand_model: '2D image', price: 8600, warranty_months: 12, warranty_label: 'warranty', low_stock_threshold: 3 },
  { sku: 'PRN-80', name: 'Thermal receipt printer, 80 mm', category: 'POS hardware', price: 15200, warranty_months: 12, warranty_label: 'warranty', low_stock_threshold: 2 },
  { sku: 'ROLL-80', name: 'Printer paper roll', category: 'Consumables', unit: 'roll', price: 240, low_stock_threshold: 10 },
  { sku: 'TAB-SET', name: 'Tablet set, 11 inch', dn_name: 'Tablet, 11 inch', category: 'Tablets', brand_model: '6 GB / 128 GB', unit: 'set', price: 89000, track_serials: true, warranty_months: 12, warranty_label: 'guarantee', low_stock_threshold: 1, dn_components: [{ name: 'Screen protector' }, { name: 'Pouch' }, { name: 'Charging dock' }] },
  { sku: 'KBD', name: 'Wired keyboard', category: 'Peripherals', price: 1400, low_stock_threshold: 2 },
  { sku: 'MOUSE', name: 'Wired mouse', category: 'Peripherals', price: 850, low_stock_threshold: 2 },
  { sku: 'CABLE-3M', name: 'Network cable, 3 m', category: 'Peripherals', price: null },
  { sku: 'ID-CARD', name: 'Staff ID card with lanyard', category: 'Consumables', price: 0, is_free: true, is_stock: false }
].map((p, i) => ({ unit: 'pcs', kind: 'hardware', is_stock: true, is_free: false, track_serials: false, low_stock_threshold: 0, dn_components: none, sort_order: (i + 1) * 10, ...p })))
const G = Object.fromEntries(products.map(p => [p.sku, p.id]))
const locations = await insert('public.inv_locations', [
  { kind: 'office', name: 'Office', address: 'Kandy' }, { kind: 'vehicle', name: 'Van 1' }, { kind: 'vehicle', name: 'Van 2', active: false },
  ...[['Lakeview Main Store', 'Lake Round, Kandy', 'Mr. Saman Herath', '077 000 2001'], ['Lakeview Gampola', 'Nuwara Eliya Road, Gampola', 'Ms. Dinithi Peiris', '077 000 2002'], ['Lakeview Matale', 'Trincomalee Street, Matale', 'Mr. Kasun Abeysinghe', '077 000 2003'], ['Lakeview Kegalle', 'Main Street, Kegalle', 'Mrs. Nadeeka Rathnayake', '077 000 2004'], ['Lakeview Kurunegala Bus Stand Branch', 'No. 12, New Bus Stand Complex, Kurunegala', 'Mr. Fazil Hameed', '077 000 2005']]
    .map(([name, address, manager_name, manager_mobile]) => ({ kind: 'site', name, address, manager_name, manager_mobile, client_id: client.id }))
].map((l, i) => ({ client_id: null, active: true, ...l, sort_order: (i + 1) * 10 })))
const L = locations.map(l => l.id), [OFFICE, VAN, , MAIN, GAMPOLA, MATALE, KEGALLE] = L
const move = (type, moved_on, list, from, to, extra = {}) => insert('public.inv_movements', list.map(([sku, qty]) => ({ type, moved_on, product_id: G[sku], qty, from_location_id: from, to_location_id: to, ...extra })))
await move('OPENING', day(-100), [['POS-I5', 2], ['SCN-2D', 4], ['PRN-80', 3], ['ROLL-80', 24], ['KBD', 5], ['MOUSE', 5], ['CABLE-3M', 6]], null, OFFICE, { reference: 'First count' })
await move('PURCHASE', day(-95), [['POS-I5', 6], ['TAB-SET', 5]], null, OFFICE, { reference: 'Bill 4471' })
await move('PURCHASE', day(-70), [['SCN-2D', 6], ['PRN-80', 6], ['ROLL-80', 20]], null, OFFICE, { reference: 'Bill 4530' })
const deployment = async (date, sites, status, lines) => (await insert('public.inv_deployments', [{ client_id: client.id, deploy_date: date, vehicle_id: VAN, staff: 'Dilshan, Ruwan', site_ids: sites, status, planned_lines: lines.map(([sku, qty]) => ({ product_id: G[sku], qty })), created_by: nimal }]))[0].id
const deliver = async (site, from, date, lines, dep) => (await run(`select public.inv_deliver(${lit(site)}, ${lit(from)}, ${lit(date)}, ${lit(JSON.stringify(lines.map(([sku, qty]) => ({ product_id: G[sku], qty }))))}::jsonb, ${lit(dep)}, '{"billing":"Invoice to follow"}'::jsonb) as id`)).rows[0].id
const dn1 = await deliver(MAIN, OFFICE, day(-88), [['POS-I5', 2], ['SCN-2D', 2], ['PRN-80', 2], ['TAB-SET', 1], ['ROLL-80', 10], ['KBD', 1], ['MOUSE', 1], ['ID-CARD', 6]])
const trip = [['POS-I5', 2], ['SCN-2D', 2], ['PRN-80', 2], ['ROLL-80', 10], ['TAB-SET', 2], ['MOUSE', 2]]
const d1 = await deployment(day(-40), [GAMPOLA, MATALE], 'closed', trip)
await move('TRANSFER_TO_VEHICLE', day(-40), trip, OFFICE, VAN, { deployment_id: d1, reference: `Deployment ${day(-40)}` })
const half = trip.map(([k, q]) => [k, q / 2])
const dn2 = await deliver(GAMPOLA, VAN, day(-40), half.filter(([k]) => k !== 'MOUSE'), d1)
const dn3 = await deliver(MATALE, VAN, day(-40), half, d1)
await move('RETURN_TO_OFFICE', day(-39), [['MOUSE', 1]], VAN, OFFICE, { deployment_id: d1, reference: `Deployment ${day(-40)}` })
const d2 = await deployment(day(0), [KEGALLE, L[7]], 'loaded', [['POS-I5', 2], ['SCN-2D', 2], ['PRN-80', 2], ['ROLL-80', 8]])
await move('TRANSFER_TO_VEHICLE', day(0), [['POS-I5', 2], ['SCN-2D', 2], ['PRN-80', 2], ['ROLL-80', 8]], OFFICE, VAN, { deployment_id: d2, reference: `Deployment ${day(0)}` })
await deployment(day(9), [L[7]], 'planned', [['TAB-SET', 1]])
await insert('public.inv_movements', [
  { type: 'DAMAGED', moved_on: day(-33), product_id: G['PRN-80'], qty: 1, from_location_id: OFFICE, to_location_id: null, reason: 'Fell from the shelf' },
  { type: 'ADJUSTMENT', moved_on: day(-20), product_id: G['CABLE-3M'], qty: 2, from_location_id: null, to_location_id: OFFICE, reason: 'Found in the van' }
])

const line = (group, label, dn, sku, qty, extra = {}) => { const p = products.find(x => x.sku === sku); return { group, group_label: label, group_kind: 'outlet', dn_no: dn, product_id: p.id, description: p.name, qty, unit_price: p.is_free === 't' ? 0 : Number(p.price), is_free: p.is_free === 't', kind: p.kind, ...extra } }
const createInvoice = async (date, due, title, sites, lines, dns, replaces = []) => (await run(`select public.inv_create_invoice(${lit(client.id)}, ${lit(date)}, ${lit(due)}, ${lit(title)}, null, array[${sites.map(lit)}]::uuid[], ${lit(JSON.stringify(lines))}::jsonb, '{}'::jsonb, array[${replaces.map(lit)}]::uuid[], array[${dns.map(lit)}]::uuid[]) as id`)).rows[0].id
const A = ['SW-STORE', 'POS-I5', 'SCN-2D', 'PRN-80', 'TAB-SET', 'KBD', 'MOUSE', 'ID-CARD'].map((k, i) => line('a', 'Lakeview Main Store', 'WIT-DN-2026-041-01', k, [1, 2, 2, 2, 1, 1, 1, 6][i]))
const i1 = await createInvoice(day(-86), day(-72), 'Software & Hardware — Main store', [MAIN], A, [dn1])
const pay = (invoiceId, on, amount, method, cheque) => run(`select public.inv_record_payment(${lit(invoiceId)}, ${lit(on)}, ${amount}, ${lit(method)}, ${lit(cheque)}, null, null, null, null, null, '{}'::jsonb)`)
const total = async docId => Number((await run(`select total from public.inv_documents where id = ${lit(docId)}`)).rows[0].total)
await pay(i1, day(-70), await total(i1), 'bank_transfer', null)
const B = ['SW-STORE', 'POS-I5', 'SCN-2D', 'PRN-80', 'TAB-SET'].map(k => line('b', 'Lakeview Gampola', 'WIT-DN-2026-041-02', k, 1))
const D = ['SW-STORE', 'POS-I5', 'SCN-2D', 'PRN-80', 'TAB-SET', 'MOUSE'].map(k => line('c', 'Lakeview Matale', 'WIT-DN-2026-041-03', k, 1))
const i2 = await createInvoice(day(-36), day(-22), 'Hardware — Gampola', [GAMPOLA], B.slice(1), [dn2])
const i3 = await createInvoice(day(-34), day(6), 'Software & Hardware — Gampola and Matale', [GAMPOLA, MATALE], [...B, ...D], [dn2, dn3], [i2])
await pay(i3, day(-9), 250000, 'cheque', '004417')
await insert('public.inv_count_sheets', [{ counted_on: day(-15), location_id: OFFICE, notes: 'Counted by Dilshan after closing.', created_by: nimal, lines: [
  { label: 'POS terminal', product_ids: [G['POS-I5']], used: 5, left: 4 }, { label: 'Scanner', product_ids: [G['SCN-2D']], used: 4, left: 6 },
  { label: 'Receipt printer', product_ids: [G['PRN-80']], used: 5, left: 4, note: '1 broken' }, { label: 'Tablet', product_ids: [G['TAB-SET']], used: 3, left: 2 },
  { label: 'Paper roll', product_ids: [G['ROLL-80']], used: 26, left: 24 }, { label: 'Network cable', product_ids: [G['CABLE-3M']], left: 8 }] }])
await asUser(null)

const { rows: [n] } = await run(`select (select count(*) from customers) c, (select count(*) from projects) p, (select count(*) from invoices) i, (select count(*) from expenses) e, (select count(*) from tasks) t, (select count(*) from inv_documents) d, (select count(*) from inv_movements) m`)
console.log(`Seeded: ${n.c} customers, ${n.p} projects, ${n.i} invoices, ${n.e} expenses, ${n.t} tasks, ${n.d} inventory documents, ${n.m} stock movements`)
db.end()

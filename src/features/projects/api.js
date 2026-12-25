import { supabase } from '@/lib/supabase'
import { generateUniqueSlug } from '@/lib/slug'
import { fetchAll } from '@/lib/fetchAll'
import { today } from '@/lib/dates'

const DEFAULT_COLUMNS = [
  { name: 'To do',       position: 0 },
  { name: 'In progress', position: 1 },
  { name: 'In review',   position: 2 },
  { name: 'Done',        position: 3 }
]

export const listProjects = () => fetchAll(() => supabase
  .from('projects')
  .select('id, slug, name, status, budget, start_date, end_date, created_at, customer_id, customer:customers(id,slug,name,company)')
  .order('created_at', { ascending: false }).order('id'))

export async function getProject(id) {
  const { data, error } = await supabase
    .from('projects')
    .select('*, customer:customers(id,slug,name,company,email)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

/**
 * Lookup by slug (e.g. 'onscene'). Used by the detail page when reading
 * the slug from the URL. Returns `null` if the slug doesn't match a row
 * — callers should render a "not found" state in that case. We use
 * `.maybeSingle()` (not `.single()`) so a missing row returns null
 * instead of a 406 from PostgREST.
 */
export async function getProjectBySlug(slug) {
  const { data, error } = await supabase
    .from('projects')
    .select('*, customer:customers(id,slug,name,company,email)')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function createProject(payload) {
  const { data: { user } } = await supabase.auth.getUser()
  const slug = await generateUniqueSlug('projects', payload.name)
  const { data: project, error } = await supabase
    .from('projects')
    .insert({ ...payload, slug, created_by: user?.id })
    .select()
    .single()
  if (error) throw error

  // Best-effort default columns. If this fails the project still exists;
  // the user can add columns manually from the board.
  try {
    await supabase
      .from('task_columns')
      .insert(DEFAULT_COLUMNS.map(c => ({ ...c, project_id: project.id, created_by: user?.id })))
  } catch (e) {
    console.warn('[projects] failed to seed default columns:', e?.message)
  }
  return project
}

export async function updateProject(id, updates) {
  // If the name changed, regenerate the slug to match.
  let next = updates
  if (typeof updates.name === 'string' && updates.name.trim()) {
    const slug = await generateUniqueSlug('projects', updates.name, { excludeId: id })
    next = { ...updates, slug }
  }
  const { data, error } = await supabase
    .from('projects')
    .update(next)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteProject(id) {
  const { error } = await supabase.from('projects').delete().eq('id', id)
  if (error) throw error
}

// Project updates (immutable timeline)
export async function listProjectUpdates(projectId) {
  const { data, error } = await supabase
    .from('project_updates')
    .select('id, body, created_at, created_by, author:profiles!project_updates_created_by_profile_fkey(id,full_name,avatar_url)')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function addProjectUpdate(projectId, body) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('project_updates')
    .insert({ project_id: projectId, body, created_by: user?.id })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function listProjectInvoices(projectId) {
  const { data, error } = await supabase
    .from('invoices')
    .select('id, invoice_no, status, total, issue_date, due_date, paid_at')
    .eq('project_id', projectId)
    .order('issue_date', { ascending: false })
  if (error) throw error
  return data
}

export const listProjectExpenses = projectId => fetchAll(() => supabase
  .from('expenses')
  .select('id, description, category, amount, expense_date')
  .eq('project_id', projectId)
  .order('expense_date', { ascending: false }).order('id'))

// ---------- Phases ---------------------------------------------------------

export const PHASE_STATUSES = [
  { value: 'not_started', label: 'Not started', mark: 'open', tone: 'plain' },
  { value: 'in_progress', label: 'In progress', mark: 'half', tone: 'blue' },
  { value: 'in_review',   label: 'In review',   mark: 'half', tone: 'warn' },
  { value: 'completed',   label: 'Completed',   mark: 'done', tone: 'good' },
  { value: 'on_hold',     label: 'On hold',     mark: 'hold', tone: 'warn' },
  { value: 'cancelled',   label: 'Cancelled',   mark: 'stop', tone: 'plain' }
]

export async function listProjectPhases(projectId) {
  const { data, error } = await supabase
    .from('project_phases')
    .select('*, deliverables:phase_deliverables(id, body, done, position, verification)')
    .eq('project_id', projectId)
    .order('position').order('created_at')
  if (error) throw error
  return (data ?? []).map(p => ({
    ...p,
    deliverables: (p.deliverables ?? []).slice().sort((a, b) => a.position - b.position)
  }))
}

/** One after the last. Counting the rows would give a place twice once something was deleted. */
async function nextPosition(table, column, id) {
  const { data, error } = await supabase.from(table).select('position').eq(column, id).order('position', { ascending: false }).limit(1)
  if (error) throw error
  return data.length ? data[0].position + 1 : 0
}

export async function createPhase({ projectId, name, description, status, start_date, end_date, amount, notes, position }) {
  const { data: { user } } = await supabase.auth.getUser()
  const pos = position ?? await nextPosition('project_phases', 'project_id', projectId)
  const { data, error } = await supabase.from('project_phases').insert({
    project_id: projectId, position: pos, name,
    description: description ?? null,
    status: status ?? 'not_started',
    start_date: start_date ?? null,
    end_date: end_date ?? null,
    amount: amount == null || amount === '' ? null : Number(amount),
    notes: notes ?? null,
    created_by: user?.id
  }).select().single()
  if (error) throw error
  return data
}

export async function updatePhase(id, updates) {
  const { data, error } = await supabase
    .from('project_phases').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deletePhase(id) {
  const { error } = await supabase.from('project_phases').delete().eq('id', id)
  if (error) throw error
}

export async function reorderPhases(orderedIds) {
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase.from('project_phases').update({ position: i }).eq('id', orderedIds[i])
    if (error) throw error
  }
}

export async function addDeliverable(phaseId, body, verification) {
  const { data, error } = await supabase.from('phase_deliverables').insert({
    phase_id: phaseId, body, verification: verification ?? null, position: await nextPosition('phase_deliverables', 'phase_id', phaseId)
  }).select().single()
  if (error) throw error
  return data
}

export async function updateDeliverable(id, updates) {
  const { data, error } = await supabase
    .from('phase_deliverables').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteDeliverable(id) {
  const { error } = await supabase.from('phase_deliverables').delete().eq('id', id)
  if (error) throw error
}

// ---------- Documents -----------------------------------------------------

export const DOCUMENT_KINDS = ['Contract', 'Quotation', 'Invoice', 'Requirement', 'Proposal', 'Design', 'Report', 'Agreement', 'Specification', 'Other']
  .map(label => ({ value: label.toLowerCase(), label }))

const BUCKET = 'project-documents'
const removeFile = path => path && supabase.storage.from(BUCKET).remove([path]).catch(() => {}) // an orphan file does no harm

async function putFile(projectId, file) {
  const storage_path = `projects/${projectId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error } = await supabase.storage.from(BUCKET).upload(storage_path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
  if (error) throw error
  return { storage_path, file_name: file.name, mime_type: file.type || null, size_bytes: file.size }
}

export async function listProjectDocuments(projectId, kind) {
  let q = supabase
    .from('project_documents')
    .select('*, author:profiles!project_documents_created_by_profile_fkey(id,full_name,avatar_url)')
    .eq('project_id', projectId)
    .order('doc_date', { ascending: false })
    .order('created_at', { ascending: false })
  if (kind) q = q.eq('kind', kind)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function createDocument({ projectId, file, ...values }) {
  const { data: { user } } = await supabase.auth.getUser()
  const stored = file ? await putFile(projectId, file) : {}
  const { data, error } = await supabase.from('project_documents')
    .insert({ project_id: projectId, doc_date: today(), ...values, ...stored, created_by: user?.id }).select().single()
  if (error) { await removeFile(stored.storage_path); throw error }
  return data
}

/**
 * `file`: a File replaces the one that is there, null takes it away, undefined leaves it.
 * The old file goes last, when the record no longer points at it: if anything fails before, nothing is lost.
 */
export async function updateDocument(doc, { file, ...values }) {
  const stored = file ? await putFile(doc.project_id, file)
    : file === null ? { storage_path: null, file_name: null, mime_type: null, size_bytes: null } : {}
  const { data, error } = await supabase.from('project_documents').update({ ...values, ...stored }).eq('id', doc.id).select().single()
  if (error) { if (file) await removeFile(stored.storage_path); throw error }
  if (file !== undefined && doc.storage_path !== data.storage_path) await removeFile(doc.storage_path)
  return data
}

export async function deleteDocument(doc) {
  const { error } = await supabase.from('project_documents').delete().eq('id', doc.id)
  if (error) throw error
  await removeFile(doc.storage_path)
}

export async function getDocumentSignedUrl(path, seconds = 3600) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, seconds)
  if (error) throw error
  return data.signedUrl
}

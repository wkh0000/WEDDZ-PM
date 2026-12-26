import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { isUuid } from '@/lib/slug'
import { getProject, getProjectBySlug } from '@/features/projects/api'

const ok = ({ data, error }) => { if (error) throw error; return data }
const me = async () => (await supabase.auth.getUser()).data.user?.id
/** Writes a line of the history. The change itself has worked by then, so a line that fails is not worth an error. */
const note = async (task_id, kind, payload = {}) => { await supabase.from('task_activity').insert({ task_id, actor_id: await me(), kind, payload }) }

// ---------- the board ----------
// People are in task_assignees. tasks.assignee_id is an older field that keeps the first of them;
// the assistant and the server still read it, so both are written together.
const TASK = `*,
  assignee:profiles!tasks_assignee_id_fkey(id,full_name,avatar_url), assignees:task_assignees(profile:profiles(id,full_name,avatar_url)),
  labels:task_label_assignments(label:task_labels(id,name,color)), comments:task_comments(id), checklist:task_checklist_items(id,done), attachments:task_attachments(id)`

function tidy({ assignee, assignees, labels, comments, checklist, attachments, ...t }) {
  const people = (assignees ?? []).map(a => a.profile).filter(Boolean)
  if (assignee && !people.some(p => p.id === assignee.id)) people.unshift(assignee)
  return { ...t, assignees: people, labels: (labels ?? []).map(l => l.label).filter(Boolean), comment_count: comments?.length ?? 0, checklist_total: checklist?.length ?? 0, checklist_done: checklist?.filter(c => c.done).length ?? 0, attachment_count: attachments?.length ?? 0 }
}

export async function loadBoard(slug) {
  const project = isUuid(slug) ? await getProject(slug) : await getProjectBySlug(slug)
  if (!project) return { project: null }
  const by = (table, select = '*') => supabase.from(table).select(select).eq('project_id', project.id)
  const [columns, tasks, labels, people] = await Promise.all([
    by('task_columns').order('position').order('created_at').then(ok), fetchAll(() => by('tasks', TASK).order('position').order('id')), by('task_labels').order('name').then(ok),
    supabase.from('profiles').select('id,full_name,email,avatar_url,active,role').order('full_name').then(ok)
  ])
  const team = people.map(p => ({ ...p, full_name: p.full_name || p.email })), known = new Map(team.map(p => [p.id, p]))
  return { project, columns, tasks: tasks.map(tidy).map(t => ({ ...t, assignees: t.assignees.map(p => known.get(p.id) ?? p) })), labels, people: team }
}

// ---------- columns ----------
export async function createColumn(project_id, name, columns) {
  return ok(await supabase.from('task_columns').insert({ project_id, name, position: Math.max(-1, ...columns.map(c => c.position)) + 1, created_by: await me() }).select().single())
}
export const renameColumn = async (id, name) => ok(await supabase.from('task_columns').update({ name }).eq('id', id))
export const orderColumns = columns => Promise.all(columns.map(async (c, i) => ok(await supabase.from('task_columns').update({ position: i }).eq('id', c.id))))
/** Its tasks go with it, or move to the end of another column first. */
export async function deleteColumn(id, moveTo, tasks, position) {
  if (moveTo) for (const [i, t] of tasks.entries()) ok(await supabase.from('tasks').update({ column_id: moveTo, position: position + i }).eq('id', t.id))
  ok(await supabase.from('task_columns').delete().eq('id', id))
}

// ---------- tasks ----------
export async function createTask({ people = [], ...values }) {
  const task = ok(await supabase.from('tasks').insert({ ...values, assignee_id: people[0]?.id ?? null, created_by: await me() }).select().single())
  if (people.length) ok(await supabase.from('task_assignees').insert(people.map(p => ({ task_id: task.id, profile_id: p.id }))))
  note(task.id, 'created', { title: task.title, assignee_count: people.length })
  return { ...tidy(task), assignees: people }
}
export async function updateTask(id, values) {
  ok(await supabase.from('tasks').update(values).eq('id', id))
  const [kind, payload] = 'completed_at' in values ? [values.completed_at ? 'completed' : 'reopened', {}] : 'archived_at' in values ? ['updated', { archived: !!values.archived_at }] : ['updated', values]
  note(id, kind, payload)
}
export const deleteTask = async id => ok(await supabase.from('tasks').delete().eq('id', id))
export const setPositions = rows => Promise.all(rows.map(async r => ok(await supabase.from('tasks').update({ position: r.position }).eq('id', r.id))))
/** position: that of the task it goes in front of, or one more than the last (see lib/order.js). */
export const moveTask = async (id, columnId, position) => ok(await supabase.rpc('move_task', { p_task_id: id, p_new_column_id: columnId, p_new_position: position }))

export async function setPeople(taskId, ids, before) {
  const added = ids.filter(i => !before.includes(i)), removed = before.filter(i => !ids.includes(i))
  if (removed.length) ok(await supabase.from('task_assignees').delete().eq('task_id', taskId).in('profile_id', removed))
  if (added.length) ok(await supabase.from('task_assignees').upsert(added.map(profile_id => ({ task_id: taskId, profile_id })), { onConflict: 'task_id,profile_id', ignoreDuplicates: true }))
  ok(await supabase.from('tasks').update({ assignee_id: ids[0] ?? null }).eq('id', taskId))
  if (added.length || removed.length) note(taskId, 'assigned', { added, removed, count: ids.length })
}

// ---------- labels ----------
export const createLabel = async (project_id, name, color) => ok(await supabase.from('task_labels').insert({ project_id, name, color }).select().single())
export const updateLabel = async (id, values) => ok(await supabase.from('task_labels').update(values).eq('id', id))
export const deleteLabel = async id => ok(await supabase.from('task_labels').delete().eq('id', id))
export async function setLabel(taskId, label, on) {
  if (on) { const { error } = await supabase.from('task_label_assignments').insert({ task_id: taskId, label_id: label.id }); if (error && error.code !== '23505') throw error } // it had it already
  else ok(await supabase.from('task_label_assignments').delete().eq('task_id', taskId).eq('label_id', label.id))
  note(taskId, on ? 'labeled' : 'unlabeled', { name: label.name })
}

// ---------- what belongs to a task ----------
const AUTHOR = 'author:profiles(id,full_name,avatar_url)'
export async function loadTask(id) {
  const of = (table, select = '*') => supabase.from(table).select(select).eq('task_id', id)
  const [checklist, comments, files, history] = await Promise.all([
    of('task_checklist_items').order('position').order('id').then(ok), of('task_comments', `*, ${AUTHOR}`).order('created_at').then(ok), of('task_attachments').order('created_at').then(ok),
    of('task_activity', '*, actor:profiles(id,full_name,avatar_url)').order('created_at', { ascending: false }).limit(200).then(ok)
  ])
  return { checklist, comments, files, history }
}

export const addCheck = async (task_id, body, list) => ok(await supabase.from('task_checklist_items').insert({ task_id, body, position: Math.max(-1, ...list.map(i => i.position)) + 1 }).select().single())
export const setCheck = async (id, done) => ok(await supabase.from('task_checklist_items').update({ done }).eq('id', id))
export const deleteCheck = async id => ok(await supabase.from('task_checklist_items').delete().eq('id', id))

export async function addComment(task_id, body) {
  const comment = ok(await supabase.from('task_comments').insert({ task_id, body, author_id: await me() }).select(`*, ${AUTHOR}`).single())
  note(task_id, 'commented', { snippet: body.slice(0, 80) })
  return comment
}
export const deleteComment = async id => ok(await supabase.from('task_comments').delete().eq('id', id))

const BUCKET = 'task-attachments'
export async function addFile(task_id, file) {
  const storage_path = `tasks/${task_id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error } = await supabase.storage.from(BUCKET).upload(storage_path, file, { contentType: file.type || 'application/octet-stream' })
  if (error) throw error
  const { data, error: e } = await supabase.from('task_attachments').insert({ task_id, uploaded_by: await me(), file_name: file.name, storage_path, mime_type: file.type || null, size_bytes: file.size }).select().single()
  if (e) { await supabase.storage.from(BUCKET).remove([storage_path]); throw e }
  note(task_id, 'attached', { file_name: file.name })
  return data
}
export const fileUrl = async path => ok(await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)).signedUrl
export async function deleteFile(f) {
  ok(await supabase.from('task_attachments').delete().eq('id', f.id))
  await supabase.storage.from(BUCKET).remove([f.storage_path]).catch(() => {})
}

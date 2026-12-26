import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { Plus, Rows3, Tags } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import Check from '@/components/ui/Check'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useMedia } from '@/hooks/useMedia'
import { useTitle } from '@/hooks/usePage'
import { count } from '@/lib/format'
import { say } from '@/lib/errors'
import { createColumn, createTask, deleteColumn, deleteTask, loadBoard, moveTask, orderColumns, renameColumn, setLabel, setPeople, setPositions, updateTask } from '../api'
import { inColumn, nextPosition, placeTask, untangle } from '../lib/order'
import { filterTasks } from '../lib/words'
import { useBoardRealtime } from '../hooks/useBoardRealtime'
import BoardFilters, { NO_FILTER } from '../components/BoardFilters'
import Column from '../components/Column'
import LabelsModal from '../components/LabelsModal'
import { CardFace } from '../components/TaskCard'
import TaskDrawer from '../components/TaskDrawer'

const SMALL = 'weddzpm.board.density'

/** Where a dragged thing would land: the column under the pointer, and in it the card below the pointer. */
function landing({ active, droppableRects: rects, droppableContainers: all, pointerCoordinates: at }) {
  if (!at) return []
  const box = c => rects.get(c.id), list = all.map(c => ({ c, r: box(c), d: c.data.current })).filter(x => x.r && x.d)
  const columns = list.filter(x => x.d.type === 'column').sort((a, b) => a.r.left - b.r.left)
  const far = r => Math.max(r.left - at.x, 0, at.x - r.right)
  const column = [...columns].sort((a, b) => far(a.r) - far(b.r))[0]
  if (!column) return []
  if (active.data.current?.type === 'column') {
    const next = columns.find(x => at.x < x.r.left + x.r.width / 2)
    return [{ id: column.c.id, data: { before: next?.d.id ?? null } }]
  }
  const cards = list.filter(x => x.d.type === 'task' && x.d.columnId === column.d.id && x.d.id !== active.id).sort((a, b) => a.r.top - b.r.top)
  const next = cards.find(x => at.y < x.r.top + x.r.height / 2)
  return [{ id: column.c.id, data: { columnId: column.d.id, before: next?.d.id ?? null } }]
}

export default function BoardPage() {
  const { slug } = useParams()
  const navigate = useNavigate(), toast = useToast(), { user } = useAuth()
  const phone = useMedia('(max-width: 767px)')
  const { data, error, loading, reload, set } = useLoad(`board:${slug}`, () => loadBoard(slug))
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState(NO_FILTER)
  const [small, setSmall] = useState(() => localStorage.getItem(SMALL) === 'compact')
  const [drag, setDrag] = useState(null)   // { type, id } while something is in the air
  const [land, setLand] = useState(null)   // where it would come down
  const [adding, setAdding] = useState(null)
  const [tab, setTab] = useState(null)
  const [labelsOpen, setLabelsOpen] = useState(false)
  const [newColumn, setNewColumn] = useState(false)
  const [removing, setRemoving] = useState(null) // { task } or { column }
  const [busy, setBusy] = useState(false)
  const opened = useRef(false)

  const { project, columns = [], tasks = [], labels = [], people = [] } = data ?? {}
  useTitle(project ? `${project.name}, board` : 'Board')
  useEffect(() => { if (project && project.slug !== slug) navigate(`/projects/${project.slug}/board`, { replace: true }) }, [project, slug, navigate])
  useBoardRealtime(project?.id, reload, !!drag)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 230, tolerance: 8 } }))

  const visible = useMemo(() => filterTasks(tasks, filter, user?.id), [tasks, filter, user?.id])
  const filtered = Object.values(filter).some(Boolean)
  const open = tasks.find(t => t.id === params.get('task')) ?? null
  const column = columns.find(c => c.id === tab) ?? columns[0]

  if (error && !data) return <LoadError error={error} onRetry={reload} what="the board" />
  if (data && !project) return <NotFoundPage title="This project is not here" to="/projects" label="See all projects">It may have been deleted or renamed.</NotFoundPage>

  // ---- opening a task: it is in the address, so it can be shared, and Back closes it on a phone
  const show = t => { opened.current = true; setParams(p => { const q = new URLSearchParams(p); q.set('task', t.id); return q }, { preventScrollReset: true }) }
  const hide = () => { if (opened.current) { opened.current = false; navigate(-1) } else setParams(p => { const q = new URLSearchParams(p); q.delete('task'); return q }, { replace: true }) }

  // ---- changes show at once and are taken back when the server refuses
  const patch = (id, values) => set(d => ({ ...d, tasks: d.tasks.map(t => (t.id === id ? { ...t, ...values } : t)) }))
  async function attempt(work, failed) { try { await work(); return true } catch (err) { toast.error(say(err, failed)); await reload(); return false } }
  function change(t, values, onlyHere) {
    patch(t.id, values ?? onlyHere)
    if (!values) return
    attempt(() => updateTask(t.id, values), 'The change was not saved.')
    if ('archived_at' in values) toast.info(values.archived_at ? `“${t.title}” is archived.` : `“${t.title}” is back on the board.`, { action: { label: 'Undo', onClick: () => { patch(t.id, { archived_at: t.archived_at ?? null }); attempt(() => updateTask(t.id, { archived_at: t.archived_at ?? null }), 'It was not undone.') } } })
  }
  function changePeople(t, list) { patch(t.id, { assignees: list }); attempt(() => setPeople(t.id, list.map(p => p.id), t.assignees.map(p => p.id)), 'The people were not saved.') }
  function changeLabel(t, label, on) { patch(t.id, { labels: on ? [...t.labels, label] : t.labels.filter(l => l.id !== label.id) }); attempt(() => setLabel(t.id, label, on), 'The label was not saved.') }
  async function move(t, columnId, beforeId = null) {
    let list = tasks
    const rows = untangle(list, columnId)
    if (rows.length) list = list.map(x => ({ ...x, position: rows.find(r => r.id === x.id)?.position ?? x.position }))
    const placed = placeTask(list, t.id, columnId, beforeId)
    if (!placed) return
    set(d => ({ ...d, tasks: placed.tasks }))
    await attempt(async () => { if (rows.length) await setPositions(rows); await moveTask(t.id, columnId, placed.position) }, 'The task was not moved.')
  }
  const add = columnId => values => attempt(async () => {
    const task = await createTask({ project_id: project.id, column_id: columnId, position: nextPosition(tasks, columnId), ...values })
    set(d => ({ ...d, tasks: [...d.tasks, task] }))
  }, 'The task was not added.')
  function order(next) { set(d => ({ ...d, columns: next })); attempt(() => orderColumns(next), 'The order was not saved.') }
  const shift = (i, by) => { const next = [...columns]; next.splice(i + by, 0, ...next.splice(i, 1)); order(next) }

  function drop({ collisions }) {
    const to = collisions?.[0]?.data, d = drag
    setDrag(null); setLand(null)
    if (!to || !d) return
    if (d.type === 'task') return move(tasks.find(t => t.id === d.id), to.columnId, to.before)
    if (to.before === d.id) return
    const mine = columns.find(c => c.id === d.id), rest = columns.filter(c => c.id !== d.id), at = to.before ? rest.findIndex(c => c.id === to.before) : rest.length
    const next = [...rest.slice(0, at), mine, ...rest.slice(at)]
    if (next.some((c, i) => c.id !== columns[i].id)) order(next)
  }
  function over({ collisions }) {
    const to = collisions?.[0]?.data
    setLand(l => (l?.columnId === to?.columnId && l?.before === to?.before ? l : to ?? null))
  }
  /** The line is not drawn where the card already lies. */
  function lineIn(c) {
    if (drag?.type !== 'task' || land?.columnId !== c.id) return undefined
    const list = inColumn(visible, c.id), i = list.findIndex(t => t.id === drag.id)
    if (i >= 0 && (land.before === (list[i + 1]?.id ?? null))) return undefined
    return land.before ?? 'end'
  }

  async function removeTask() {
    setBusy(true)
    const t = removing.task
    if (await attempt(() => deleteTask(t.id), 'The task was not deleted.')) { hide(); set(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== t.id) })); toast.success('Task deleted.') }
    setBusy(false); setRemoving(null)
  }

  const inside = (c, i) => (
    <Column
      key={c.id} column={c} tasks={inColumn(visible, c.id)} line={lineIn(c)} phone={phone} people={people} first={i === 0} last={i === columns.length - 1}
      adding={adding === c.id} setAdding={on => setAdding(on ? c.id : null)} emptyText={filtered ? 'Nothing here matches.' : 'No tasks.'} onAdd={add(c.id)}
      onRename={name => { set(d => ({ ...d, columns: d.columns.map(x => (x.id === c.id ? { ...x, name } : x)) })); attempt(() => renameColumn(c.id, name), 'The name was not saved.') }}
      onDelete={() => setRemoving({ column: c })} onShift={by => shift(i, by)}
      card={{ small, columns, onOpen: show, onMove: (t, id) => { move(t, id); toast.success(`“${t.title}” is in ${columns.find(c => c.id === id).name}.`) }, onDone: (t, on) => change(t, { completed_at: on ? new Date().toISOString() : null }), onArchive: (t, on) => change(t, { archived_at: on ? new Date().toISOString() : null }) }}
    />
  )
  const flying = drag?.type === 'task' && tasks.find(t => t.id === drag.id), shift2 = drag?.type === 'column' && land

  return (
    <div data-full="" className="md:-mb-10">
      <PageHeader
        className="mb-4" back={{ to: `/projects/${slug}`, label: project?.name ?? 'Project' }} title="Board" loading={loading}
        actions={project && columns.length > 0 && <>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding((phone ? column : columns[0]).id)}>Add task</Button>
          <RowMenu label="More for this board" items={[
            { label: 'Labels', icon: Tags, onClick: () => setLabelsOpen(true) }, { label: 'Add a column', icon: Plus, onClick: () => setNewColumn(true) },
            phone && { label: `Rename “${column.name}”`, onClick: () => setRemoving({ rename: column }) }, phone && { label: `Delete “${column.name}”…`, danger: true, onClick: () => setRemoving({ column }) },
            { separator: true }, { label: 'Small cards', icon: Rows3, checked: small, onClick: () => { setSmall(!small); localStorage.setItem(SMALL, small ? 'comfortable' : 'compact') } }
          ]} />
        </>}
      />
      {loading ? <div role="status" aria-label="Loading" className="flex gap-3 overflow-hidden">{[1, 2, 3, 4].map(i => <span key={i} className="bone h-[55vh] w-[292px] shrink-0 !rounded-lg" />)}</div>
        : !columns.length ? <EmptyState title="This board is empty" description="Columns are the steps a task goes through, such as To do, Doing and Done." action={<Button onClick={() => setNewColumn(true)}>Add a column</Button>} />
        : (
          <DndContext sensors={sensors} collisionDetection={landing} onDragStart={e => setDrag({ type: e.active.data.current.type, id: e.active.data.current.id ?? e.active.id })} onDragMove={over} onDragEnd={drop} onDragCancel={() => { setDrag(null); setLand(null) }}>
            <BoardFilters value={filter} onChange={setFilter} people={people.filter(p => tasks.some(t => t.assignees.some(a => a.id === p.id)))} labels={labels} />
            {phone ? <>
              <Tabs className="mb-3" label="Columns" value={column.id} onChange={setTab} items={columns.map(c => ({ value: c.id, label: c.name, count: inColumn(visible, c.id).length }))} />
              {inside(column, columns.indexOf(column))}
            </> : (
              <div role="region" aria-label="Columns" tabIndex={0} className="scroll-calm -mx-6 max-h-[max(440px,calc(100dvh-226px))] overflow-auto px-6 pb-4 lg:-mx-9 lg:px-9 [overscroll-behavior-y:auto]">
                <div className="flex w-max items-stretch gap-3">
                  {columns.map((c, i) => (
                    <div key={c.id} className="relative flex">
                      {shift2 && land.before === c.id && c.id !== drag.id && columns[i - 1]?.id !== drag.id && <div aria-hidden="true" className="absolute inset-y-0 -left-[7px] w-0.5 rounded-full bg-accent" />}
                      {inside(c, i)}
                      {shift2 && land.before === null && i === columns.length - 1 && c.id !== drag.id && <div aria-hidden="true" className="absolute inset-y-0 -right-[7px] w-0.5 rounded-full bg-accent" />}
                    </div>
                  ))}
                  <Button variant="quiet" className="mt-1" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setNewColumn(true)}>Add a column</Button>
                </div>
              </div>
            )}
            <DragOverlay dropAnimation={null}>
              {flying ? <CardFace task={flying} small={small} className="cursor-grabbing shadow-pop" />
                : drag?.type === 'column' ? <div className="flex h-11 w-[292px] cursor-grabbing items-center rounded-lg bg-side px-4 font-semibold shadow-pop">{columns.find(c => c.id === drag.id)?.name}</div> : null}
            </DragOverlay>
          </DndContext>
        )}

      <TaskDrawer task={open} onClose={hide} columns={columns} people={people} labels={labels} onChange={change} onPeople={changePeople} onLabel={changeLabel} onMove={(t, id) => move(t, id)} onLabels={() => setLabelsOpen(true)} onDelete={task => setRemoving({ task })} />
      <LabelsModal open={labelsOpen} onClose={() => setLabelsOpen(false)} projectId={project?.id} labels={labels} tasks={tasks} onChange={list => set(d => ({ ...d, labels: list, tasks: d.tasks.map(t => ({ ...t, labels: t.labels.map(l => list.find(x => x.id === l.id)).filter(Boolean) })) }))} />
      <ColumnName
        open={newColumn || !!removing?.rename} column={removing?.rename} onClose={() => { setNewColumn(false); setRemoving(null) }}
        onSave={async name => {
          if (removing?.rename) { await renameColumn(removing.rename.id, name); set(d => ({ ...d, columns: d.columns.map(c => (c.id === removing.rename.id ? { ...c, name } : c)) })) }
          else { const c = await createColumn(project.id, name, columns); set(d => ({ ...d, columns: [...d.columns, c] })); setTab(c.id) }
        }}
      />
      <ConfirmDialog open={!!removing?.task} onClose={() => setRemoving(null)} onConfirm={removeTask} loading={busy} title={`Delete “${removing?.task?.title}”?`} description="Its checklist, comments and files go too. This cannot be undone. Archiving hides it and keeps everything." confirmLabel="Delete task" />
      <DeleteColumn column={removing?.column} columns={columns} tasks={tasks} onClose={() => setRemoving(null)} onDone={reload} />
    </div>
  )
}

function ColumnName({ open, column, onClose, onSave }) {
  const f = useForm(open, () => ({ name: column?.name ?? '' }))
  return (
    <FormModal open={open} onClose={onClose} form={f} width="sm" title={column ? 'Rename column' : 'Add a column'} submitLabel={column ? 'Save' : 'Add column'} onSubmit={() => f.submit(v => ({ name: !v.name.trim() && 'Give it a name.' }), async v => { await onSave(v.name.trim()); onClose() }, 'The column was not saved.')}>
      <Input label="Name" placeholder="Waiting for the customer" {...f.field('name')} />
    </FormModal>
  )
}

/** Counts every task in it, also the archived ones and those a filter hides, and offers to keep them. */
function DeleteColumn({ column, columns, tasks, onClose, onDone }) {
  const toast = useToast()
  const mine = column ? inColumn(tasks, column.id) : [], others = columns.filter(c => c.id !== column?.id), old = mine.filter(t => t.archived_at).length
  const f = useForm(!!column, () => ({ keep: others.length > 0, to: others[0]?.id ?? '' }))
  const remove = () => f.submit(null, async v => {
    const to = v.keep && mine.length ? v.to : null
    await deleteColumn(column.id, to, mine, to ? nextPosition(tasks, to) : 0)
    toast.success(`${column.name} is deleted.`)
    await onDone(); onClose()
  }, 'The column was not deleted.')
  return (
    <FormModal
      open={!!column} onClose={onClose} form={{ ...f, dirty: false }} onSubmit={remove} width="sm" submitVariant="remove" title={`Delete the column ${column?.name}?`}
      submitLabel={mine.length && !f.form.keep ? `Delete it and ${count(mine.length, 'task')}` : 'Delete column'} description={mine.length ? `It has ${count(mine.length, 'task')}${old ? `, ${old} of them archived` : ''}.` : 'It is empty.'}
    >
      {mine.length > 0 && others.length > 0 && (
        <div>
          <Check type="radio" name="keep" checked={f.form.keep} onChange={() => f.set({ keep: true })} label="Keep the tasks and move them" />
          {f.form.keep && <Select hideLabel label="Move them to" options={others.map(c => ({ value: c.id, label: c.name }))} wrapClassName="mb-1 ml-[28px]" {...f.field('to')} />}
          <Check type="radio" name="keep" checked={!f.form.keep} onChange={() => f.set({ keep: false })} label="Delete the tasks too" hint="With their comments and files. This cannot be undone." />
        </div>
      )}
      {mine.length > 0 && !others.length && <p>The tasks are deleted with it, because there is no other column. This cannot be undone.</p>}
    </FormModal>
  )
}

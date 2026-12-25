import { useMemo, useState } from 'react'
import { ExternalLink, FileDown, Pencil, Plus, Trash2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { formatDate, list } from '@/lib/format'
import { openFile, webAddress } from '@/lib/openFile'
import { say } from '@/lib/errors'
import { deleteDocument, DOCUMENT_KINDS, getDocumentSignedUrl, listProjectDocuments } from '../api'
import DocumentFormModal from './DocumentFormModal'

const kindOf = d => DOCUMENT_KINDS.find(k => k.value === d.kind)?.label ?? d.kind

export default function DocumentsTab({ projectId }) {
  const toast = useToast()
  const { data: docs, error, loading, reload, set } = useLoad(`documents:${projectId}`, () => listProjectDocuments(projectId))
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [form, setForm] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (docs ?? []).filter(d => (!kind || d.kind === kind) && (!words || [d.title, d.description, d.version, d.notes, d.file_name].some(v => v?.toLowerCase().includes(words))))
  }, [docs, q, kind])

  if (error && !docs) return <LoadError error={error} onRetry={reload} what="the documents" />
  if (loading) return <TableBones cols={4} rows={4} />

  const link = d => webAddress(d.external_url)
  async function open(d) {
    try { await openFile(() => getDocumentSignedUrl(d.storage_path)) } catch (err) { toast.error(say(err, 'The file did not open.')) }
  }
  async function remove() {
    setBusy(true)
    try { await deleteDocument(removing); toast.success('Document deleted.'); set(all => all.filter(d => d.id !== removing.id)); setRemoving(null) }
    catch (err) { toast.error(say(err, 'The document was not deleted.')) }
    finally { setBusy(false) }
  }
  const title = 'rounded text-left font-medium text-link hover:underline'

  return (
    <>
      {!docs.length ? (
        <EmptyState title="No documents yet" description="Keep the agreement, quotations and requirements here, as files or links." action={<Button onClick={() => setForm('new')}>Add document</Button>} />
      ) : <>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {docs.length > 5 && <SearchInput value={q} onChange={setQ} placeholder="Title, version, notes…" label="Search documents" />}
          {docs.length > 1 && <Select small hideLabel label="Kind of document" value={kind} onChange={e => setKind(e.target.value)} placeholder="All kinds" wrapClassName="w-44" options={DOCUMENT_KINDS.filter(k => docs.some(d => d.kind === k.value))} />}
          <Button size="sm" variant="ghost" className="ml-auto" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add document</Button>
        </div>
        {!shown.length ? <EmptyState title="No document matches" action={<Button variant="subtle" onClick={() => { setQ(''); setKind('') }}>Show all documents</Button>} /> : (
          <Table label="Documents">
            <THead><TH>Document</TH><TH>Kind</TH><TH>Date</TH><TH align="right">Amount (LKR)</TH><TH><span className="sr-only">Actions</span></TH></THead>
            <TBody>
              {shown.map(d => (
                <TR key={d.id}>
                  <TD at="title">
                    {d.storage_path ? <button type="button" className={title} onClick={() => open(d)}>{d.title}<FileDown className="ml-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-label="(file)" /></button>
                      : link(d) ? <a className={title} href={link(d)} target="_blank" rel="noopener noreferrer">{d.title}<ExternalLink className="ml-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-label="(opens in a new tab)" /></a>
                      : <span className="font-medium">{d.title}</span>}
                    {d.version && <span className="ml-2 text-sm text-soft">{d.version}</span>}
                    {(d.description || d.notes) && <div className="line-clamp-2 max-w-read text-sm text-soft">{list([d.description, d.notes], ' ')}</div>}
                  </TD>
                  <TD>{kindOf(d)}</TD>
                  <TD className="num">{formatDate(d.doc_date)}</TD>
                  <TD at="break" align="right">{d.amount != null && <Money value={d.amount} />}</TD>
                  <TD at="end" align="right">
                    <RowMenu label={`Actions for ${d.title}`} items={[
                      d.storage_path && { label: 'Open the file', icon: FileDown, onClick: () => open(d) },
                      { label: 'Edit', icon: Pencil, onClick: () => setForm(d) },
                      { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(d) }
                    ]} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </>}
      <DocumentFormModal open={!!form} onClose={() => setForm(null)} projectId={projectId} document={form === 'new' ? null : form} onSaved={reload} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} confirmLabel="Delete document" title={`Delete “${removing?.title}”?`} description={removing?.storage_path ? 'The attached file is deleted too. This cannot be undone.' : 'This cannot be undone.'} />
    </>
  )
}

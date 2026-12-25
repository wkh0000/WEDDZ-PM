import { useState } from 'react'
import FormModal from '@/components/ui/FormModal'
import FilePicker from '@/components/ui/FilePicker'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { webAddress } from '@/lib/openFile'
import { formatBytes } from '@/lib/format'
import { createDocument, DOCUMENT_KINDS, updateDocument } from '../api'

export default function DocumentFormModal({ open, onClose, projectId, document: doc, onSaved }) {
  const toast = useToast()
  const f = useForm(open, () => ({
    kind: doc?.kind ?? 'quotation', title: doc?.title ?? '', description: doc?.description ?? '', doc_date: doc?.doc_date ?? today(), amount: doc?.amount ?? '',
    version: doc?.version ?? '', external_url: doc?.external_url ?? '', notes: doc?.notes ?? '', fileName: ''
  }))
  const [file, setFile] = useState(undefined) // undefined: leave it as it is, null: take it away, a File: put it there
  const [seen, setSeen] = useState(open)
  if (seen !== open) { setSeen(open); if (open) setFile(undefined) }
  const has = doc?.storage_path && file === undefined

  const save = () => f.submit(
    v => ({
      title: !v.title.trim() && 'Give the document a title.', doc_date: !v.doc_date && 'Which day is it from?',
      external_url: v.external_url.trim() && !webAddress(v.external_url) && 'This is not a web address. It looks like drive.google.com/…'
    }),
    async v => {
      const values = { kind: v.kind, title: v.title.trim(), description: orNull(v.description), doc_date: v.doc_date, amount: v.amount === '' ? null : Number(v.amount), version: orNull(v.version), external_url: webAddress(v.external_url), notes: orNull(v.notes) }
      if (doc) await updateDocument(doc, { ...values, file })
      else await createDocument({ projectId, ...values, file: file || null })
      toast.success(doc ? 'Document saved.' : 'Document added.')
      onSaved?.()
      onClose()
    }, 'The document was not saved.')

  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={doc ? 'Edit document' : 'Add document'} submitLabel={doc ? 'Save' : 'Add document'} width="lg">
      <Input label="Title" placeholder="Quotation for ten stores" {...f.field('title')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Kind" options={DOCUMENT_KINDS} {...f.field('kind')} />
        <Input label="Date" type="date" required {...f.field('doc_date')} />
        <Input label="Version" optional placeholder="v2" {...f.field('version')} />
      </div>
      {has ? (
        <div>
          <div className="mb-1 text-sm font-medium">File</div>
          <div className="flex min-h-11 items-center gap-2 rounded border border-line px-3">
            <span className="min-w-0 flex-1 truncate">{doc.file_name} <span className="text-soft">{formatBytes(doc.size_bytes)}</span></span>
            <Button size="sm" variant="ghost" onClick={() => { setFile(null); f.set({ fileName: '-' }) }}>Replace or remove</Button>
          </div>
        </div>
      ) : <FilePicker label="File" optional file={file} onPick={x => { setFile(x); f.set({ fileName: x?.name ?? '' }) }} hint="Up to 10 MB. For anything bigger, use a link." />}
      <Input label="Link" optional type="url" inputMode="url" spellCheck={false} placeholder="drive.google.com/…" {...f.field('external_url')} />
      <Input label="Amount" optional type="number" min={0} step="0.01" prefix="LKR" wrapClassName="sm:max-w-[calc(33.33%-11px)]" {...f.field('amount')} />
      <Textarea label="Description" optional rows={2} {...f.field('description')} />
      <Textarea label="Notes" optional rows={2} {...f.field('notes')} />
    </FormModal>
  )
}

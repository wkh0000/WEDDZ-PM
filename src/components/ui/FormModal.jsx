import { useId, useState } from 'react'
import Modal from './Modal'
import Button from './Button'
import ConfirmDialog from './ConfirmDialog'

/** A form in a dialog, with useForm. Enter saves. Closing asks first when something was typed. */
export default function FormModal({ open, onClose, form, onSubmit, title, description, submitLabel = 'Save', submitDisabled, submitVariant, width = 'md', extra, children }) {
  const id = useId()
  const [asking, setAsking] = useState(false)
  const close = () => { if (!form.busy) form.dirty ? setAsking(true) : onClose() }
  return (
    <>
      <Modal
        open={open} onClose={close} title={title} description={description} width={width}
        footer={<>
          {extra && <div className="mr-auto max-sm:w-full">{extra}</div>}
          <Button variant="subtle" onClick={close}>Cancel</Button>
          <Button type="submit" form={id} loading={form.busy} disabled={submitDisabled} variant={submitVariant}>{submitLabel}</Button>
        </>}
      >
        <form id={id} ref={form.ref} noValidate autoComplete="off" onSubmit={e => { e.preventDefault(); e.stopPropagation(); onSubmit() }} className="space-y-4">
          {form.errors.form && <p role="alert" tabIndex={-1} className="rounded bg-bad-soft px-3 py-2 text-bad">{form.errors.form}</p>}
          {children}
        </form>
      </Modal>
      <ConfirmDialog
        open={open && asking} onClose={() => setAsking(false)} title="Close without saving?" description="What you typed here will be lost."
        cancelLabel="Keep writing" confirmLabel="Don’t save" onConfirm={() => { setAsking(false); onClose() }}
      />
    </>
  )
}

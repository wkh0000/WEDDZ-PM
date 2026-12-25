import Modal from './Modal'
import Button from './Button'

/** Before something that cannot be undone. The title asks about the thing itself, the button names what will happen. */
export default function ConfirmDialog({ open, onClose, onConfirm, title, description, children, confirmLabel = 'Delete', cancelLabel = 'Cancel', variant = 'danger', loading = false }) {
  return (
    <Modal
      open={open} onClose={loading ? undefined : onClose} width="sm" role="alertdialog" title={title} description={description}
      footer={<>
        <Button variant="subtle" onClick={onClose} disabled={loading} data-autofocus>{cancelLabel}</Button>
        <Button variant={variant === 'danger' ? 'remove' : variant} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </>}
    >
      {children}
    </Modal>
  )
}

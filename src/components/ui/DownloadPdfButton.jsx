import { useState } from 'react'
import { Download } from 'lucide-react'
import Button from './Button'
import { downloadTablePdf } from '@/lib/exportPdf'
import { useToast } from '@/context/ToastContext'

/** Makes a PDF of what the list shows now. `data` is the PDF's content or a function that gives it when pressed. */
export default function DownloadPdfButton({ data, disabled = false, size = 'md', variant = 'subtle', label }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function press() {
    setBusy(true)
    try {
      const payload = typeof data === 'function' ? await data() : data
      if (!payload?.rows?.length) toast.info('There is nothing in this list to put in a PDF.')
      else await downloadTablePdf(payload)
    } catch (e) {
      toast.error(`The PDF could not be made. ${e.message ?? ''}`)
    } finally { setBusy(false) }
  }
  return <Button onClick={press} loading={busy} disabled={disabled} size={size} variant={variant} leftIcon={<Download className="h-4 w-4" />}>{label ?? <span><span className="max-sm:hidden">Download </span>PDF</span>}</Button>
}

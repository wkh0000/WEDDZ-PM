import { TableBones } from '@/components/ui/Table'

/** The outline of a page while its code or the account is on the way. */
export default function PageBones() {
  return (
    <div aria-busy="true">
      <span className="bone mb-7 mt-1 h-7 w-48" />
      <TableBones rows={6} />
    </div>
  )
}

import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/cn'

/** The name of a page and what can be done on it. back: { to, label } leads to the list it belongs to. */
export default function PageHeader({ title, description, actions, status, back, className, loading }) {
  return (
    <header className={cn('mb-5', className)}>
      {back && (
        <Link to={back.to} className="-ml-1.5 mb-1 inline-flex min-h-7 max-w-full items-center gap-0.5 rounded pr-1.5 text-sm text-soft hover:text-ink">
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{back.label}</span>
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="wide min-w-0 text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{loading ? <span className="bone my-1 h-6 w-56" /> : title}</h1>
            {status}
          </div>
          {description && <p className="mt-1 max-w-read text-soft">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/cn'
import Button from './Button'

/**
 * On a phone each row folds up by itself. Tell a cell its place with `at`:
 * title (left, first line), value (right, first line), break (a line of its own), end (the menu button), hide.
 * Cells without a place follow in the second line. On a tablet the columns in `drop` ("3 5", counted from 1) are left out.
 */
export function Table({ children, label, drop }) {
  return (
    <div className="tbl-box">
      <table role="table" aria-label={label} data-drop={drop} className="tbl">{children}</table>
    </div>
  )
}

export const THead = ({ children }) => <thead role="rowgroup"><tr role="row">{children}</tr></thead>
export const TBody = ({ children, className }) => <tbody role="rowgroup" className={className}>{children}</tbody>
export const TFoot = ({ children }) => <tfoot role="rowgroup">{children}</tfoot>

/** With `to`, the whole row opens the page. Put a real link in the title cell too: that one is for the keyboard. */
export function TR({ children, className, to, onOpen }) {
  const navigate = useNavigate()
  const open = to || onOpen
  function press(e) {
    if (!open || e.defaultPrevented || e.target.closest('a, button, input, select, label, textarea') || getSelection()?.toString()) return
    if (!to) return onOpen()
    if (e.metaKey || e.ctrlKey || e.button === 1) window.open(to, '_blank', 'noopener')
    else if (e.button === 0) navigate(to)
  }
  return <tr role="row" data-link={open ? '' : undefined} onClick={press} onAuxClick={to ? press : undefined} className={className}>{children}</tr>
}

export function TH({ children, className, align, ...props }) {
  return (
    <th role="columnheader" scope="col" data-num={align === 'right' ? '' : undefined} data-mid={align === 'center' ? '' : undefined} className={className} {...props}>
      {children}
    </th>
  )
}

export function TD({ children, className, align, at, ...props }) {
  return (
    <td role="cell" data-at={at} data-num={align === 'right' ? '' : undefined} data-mid={align === 'center' ? '' : undefined} className={className} {...props}>
      {children}
    </td>
  )
}

/** The shape of a list while it loads: as many columns and rows as are likely to come. */
export function TableBones({ cols = 5, rows = 8 }) {
  return (
    <div role="status" aria-label="Loading">
      <div className="hidden h-9 rounded bg-side sm:block" />
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-[61px] items-center gap-6 border-b border-line px-3 last:border-0 sm:h-12">
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} className={cn('bone h-3.5', c === 0 ? 'flex-[2]' : 'flex-1', c > 1 && 'hidden sm:block')} style={{ maxWidth: `${[78, 56, 68, 44, 60][(r + c) % 5]}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Under a long list, with useMore: how many are still hidden, and the button for them. */
export function ShowMore({ left, more, step = 100 }) {
  if (!left) return null
  return <div className="border-t border-line py-4 text-center"><Button variant="subtle" onClick={more}>Show {Math.min(left, step)} more of {left.toLocaleString('en-LK')}</Button></div>
}

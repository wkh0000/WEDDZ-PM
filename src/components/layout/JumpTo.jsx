import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { supabase } from '@/lib/supabase'
import { formatDate, list } from '@/lib/format'
import { useDialog } from '@/hooks/useDialog'
import { usePresence } from '@/hooks/usePresence'
import { useDebounce } from '@/hooks/useDebounce'
import Spinner from '@/components/ui/Spinner'
import { actionsFor, navFor } from './nav'

/** For a PostgREST `or`: the pattern goes in quotes, so a comma or bracket in the words cannot end it. */
const like = q => `"%${q.replace(/[\\"]/g, '\\$&').replace(/[%_]/g, '\\\\$&')}%"`
const rows = r => { if (r.error) throw r.error; return r.data }

async function find(q, role) {
  const p = like(q), top = 5
  if (role === 'inventory') {
    const [products, places, docs] = await Promise.all([
      supabase.from('inv_products').select('id,name,sku').or(`name.ilike.${p},sku.ilike.${p}`).limit(top).then(rows),
      supabase.from('inv_locations').select('id,name,address').or(`name.ilike.${p},address.ilike.${p}`).limit(top).then(rows),
      supabase.from('inv_documents').select('id,doc_no,doc_date').or(`doc_no.ilike.${p}`).limit(top).then(rows)
    ])
    return [
      { title: 'Products', items: products.map(x => ({ to: `/inventory/products?q=${encodeURIComponent(x.name)}`, label: x.name, note: x.sku })) },
      { title: 'Places', items: places.map(x => ({ to: '/inventory/locations', label: x.name, note: x.address })) },
      { title: 'Documents', items: docs.map(x => ({ to: `/inventory/documents?q=${x.doc_no}`, label: x.doc_no, note: formatDate(x.doc_date) })) }
    ]
  }
  const [customers, projects, invoices, docs, people] = await Promise.all([
    supabase.from('customers').select('slug,name,company').or(`name.ilike.${p},company.ilike.${p},phone.ilike.${p}`).limit(top).then(rows),
    supabase.from('projects').select('slug,name,customer:customers(name,company)').or(`name.ilike.${p}`).order('updated_at', { ascending: false }).limit(top).then(rows),
    supabase.from('invoices').select('invoice_no,issue_date,customer:customers(name,company)').or(`invoice_no.ilike.${p}`).order('issue_date', { ascending: false }).limit(top).then(rows),
    supabase.from('inv_documents').select('id,doc_no,doc_date').or(`doc_no.ilike.${p}`).order('doc_date', { ascending: false }).limit(top).then(rows),
    role === 'super_admin' ? supabase.from('employees').select('slug,full_name,role').or(`full_name.ilike.${p}`).limit(top).then(rows) : []
  ])
  return [
    { title: 'Customers', items: customers.map(x => ({ to: `/customers/${x.slug}`, label: x.company || x.name, note: x.company ? x.name : null })) },
    { title: 'Projects', items: projects.map(x => ({ to: `/projects/${x.slug}`, label: x.name, note: x.customer?.company || x.customer?.name })) },
    { title: 'Invoices', items: invoices.map(x => ({ to: `/invoices/${x.invoice_no}`, label: x.invoice_no, note: list([x.customer?.company || x.customer?.name, formatDate(x.issue_date)]) })) },
    { title: 'Inventory documents', items: docs.map(x => ({ to: `/inventory/documents?q=${x.doc_no}`, label: x.doc_no, note: formatDate(x.doc_date) })) },
    { title: 'Employees', items: people.map(x => ({ to: `/employees/${x.slug}`, label: x.full_name, note: x.role })) }
  ]
}

/** Type a few letters of anything and press Enter. ⌘K or Ctrl K opens it from everywhere. */
export default function JumpTo({ open, onClose, role }) {
  const [show, closing] = usePresence(open, null, 150)
  return show ? createPortal(<Box open={open} closing={closing} onClose={onClose} role={role} />, document.body) : null
}

function Box({ open, closing, onClose, role }) {
  const ref = useDialog(open, onClose)
  const id = useId(), navigate = useNavigate(), box = useRef(null)
  const [q, setQ] = useState('')
  const wanted = useDebounce(q.trim(), 140)
  const [found, setFound] = useState({ q: '', groups: [], failed: false })
  const [at, setAt] = useState(0)
  const busy = q.trim().length > 1 && found.q !== q.trim()

  useEffect(() => {
    if (wanted.length < 2) { setFound({ q: wanted, groups: [], failed: false }); return }
    let alive = true
    find(wanted, role).then(groups => alive && setFound({ q: wanted, groups, failed: false }), () => alive && setFound({ q: wanted, groups: [], failed: true }))
    return () => { alive = false }
  }, [wanted, role])

  const groups = useMemo(() => {
    const has = t => t.toLowerCase().includes(q.trim().toLowerCase())
    return [
      ...(q.trim() ? found.groups : []),
      { title: 'Start', items: actionsFor(role).filter(a => has(a.label)) },
      { title: 'Pages', items: navFor(role).flatMap(g => g.items).filter(i => has(i.label)) }
    ].filter(g => g.items.length)
  }, [q, found, role])
  const all = groups.flatMap(g => g.items)
  useEffect(() => setAt(0), [q, found])
  useEffect(() => { box.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [at])

  const go = item => { onClose(); navigate(item.to) }
  function key(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (all.length) setAt((at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length) }
    if (e.key === 'Enter' && all[at] && !busy) { e.preventDefault(); go(all[at]) }
  }
  let n = -1
  const state = closing ? '' : undefined
  return (
    <div className="fixed inset-0 z-dialog flex justify-center px-3 pt-[max(12px,env(safe-area-inset-top))] sm:pt-[9vh]">
      <div className="shade absolute inset-0" data-closing={state} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} data-closing={state} className="dialog relative flex max-h-[min(560px,calc(100dvh-24px))] w-full max-w-[600px] flex-col self-start overflow-hidden rounded-xl bg-raised shadow-dialog outline-none">
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
          <Search className="h-5 w-5 shrink-0 text-soft" aria-hidden="true" />
          <input
            data-autofocus type="text" role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={all[at] ? `${id}-${at}` : undefined} aria-label="Search"
            placeholder={role === 'inventory' ? 'Product, place or document number' : 'Customer, project, invoice number…'} value={q} onChange={e => setQ(e.target.value)} onKeyDown={key}
            autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" className="h-full min-w-0 flex-1 bg-transparent text-md outline-none"
          />
          {busy && <Spinner size="sm" label="" className="text-soft" />}
          <button type="button" className="btn h-8 px-2 text-sm text-soft hover:bg-well hover:text-ink" onClick={onClose}>Close</button>
        </div>
        <div ref={box} id={`${id}-list`} role="listbox" aria-label="Results" className="scroll-calm min-h-0 overflow-y-auto p-2">
          {groups.map(g => (
            <div key={g.title} role="group" aria-label={g.title} className="mb-1.5 last:mb-0">
              <div aria-hidden="true" className="px-2.5 pb-1 pt-1.5 text-sm text-soft">{g.title}</div>
              {g.items.map(item => {
                const i = ++n
                return (
                  <div
                    key={item.to + item.label} id={`${id}-${i}`} role="option" aria-selected={i === at} onClick={() => go(item)} onPointerMove={() => setAt(i)}
                    className={cn('flex min-h-10 cursor-pointer items-center gap-3 rounded px-2.5 py-1.5', i === at && 'bg-accent-soft')}
                  >
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.note && <span className="max-w-[45%] truncate text-sm text-soft">{item.note}</span>}
                  </div>
                )
              })}
            </div>
          ))}
          {!all.length && !busy && <p role="status" className="px-3 py-8 text-center text-soft">{found.failed ? 'The search did not get through. Check the connection and type again.' : `Nothing found for “${q.trim()}”.`}</p>}
        </div>
      </div>
    </div>
  )
}

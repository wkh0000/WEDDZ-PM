import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/cn'

/**
 * Like the index tabs at the edge of a file: the tab you are on is the same sheet as the page.
 * On a tablet it narrows to pictures with small names underneath.
 */
export default function SideNav({ groups }) {
  return (
    <aside className="no-print sticky top-band hidden h-[calc(100dvh-54px)] bg-side shadow-[inset_-1px_0_0_rgb(var(--line))] md:block">
      <nav aria-label="Main" className="scroll-calm h-full overflow-y-auto pb-6 pl-2 pt-3 lg:pl-3 lg:pt-4">
        {groups.map((g, i) => (
          <div key={g.title ?? i} className={cn(i > 0 && 'mt-2 border-t border-line pt-2 lg:mt-4 lg:border-0 lg:pt-0')}>
            {g.title && <h2 className="mb-1 hidden pl-3 text-sm text-soft lg:block">{g.title}</h2>}
            <ul>
              {g.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to} end={end}
                    className={({ isActive }) => cn(
                      'flex flex-col items-center justify-center gap-1 rounded-l border border-r-0 px-1 py-1.5 text-center text-[11px] leading-[13px] focus-visible:[outline-offset:-2px]',
                      'lg:h-9 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:py-0 lg:text-left lg:text-base',
                      isActive ? 'border-line bg-page font-semibold text-ink [&>svg]:text-accent dark:[&>svg]:text-link' : 'border-transparent text-soft hover:text-ink lg:mr-2 lg:rounded lg:hover:bg-well'
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}

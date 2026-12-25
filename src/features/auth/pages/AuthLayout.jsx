import Logo from '@/components/layout/Logo'

/** The first thing anybody sees: a sheet of the company's own letterhead. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="px-safe flex min-h-dvh flex-col items-center bg-side pt-[max(24px,env(safe-area-inset-top))] [--px:16px] sm:justify-center sm:py-10">
      <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-line bg-page">
        <div className="flex h-[76px] items-center border-b-2 border-rule bg-band px-6 sm:px-8"><Logo /></div>
        <div className="px-6 pb-7 pt-6 sm:px-8 sm:pb-8 sm:pt-7">
          <h1 className="wide text-xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-1 text-soft">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
      {footer && <div className="mt-4 text-center text-soft">{footer}</div>}
    </main>
  )
}

export const FormNote = ({ children }) => children ? <p role="alert" className="mb-4 rounded bg-bad-soft px-3 py-2 text-bad">{children}</p> : null
export const inlineLink = 'rounded font-medium text-link underline decoration-link/30 underline-offset-4 hover:decoration-link'

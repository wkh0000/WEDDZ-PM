/** The W of WEDDZ IT, drawn for a dark ground such as the band. */
export function Mark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="5 9 54 46" className={className} fill="none" strokeWidth="4.2" strokeLinecap="square" strokeMiterlimit="8" aria-hidden="true">
      <path stroke="#fff" d="M9 14 21 50 32 28 43 50 55 14M16 14l8 25 8-18 8 18 8-25" />
      <path stroke="#5B96FF" d="m20 16 8 25 4-8" />
    </svg>
  )
}

export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-band-ink">
      <Mark />
      <span className="wide text-md font-semibold leading-none">WEDDZ PM</span>
    </span>
  )
}

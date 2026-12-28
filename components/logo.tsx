/** The mark is the product: two sides, one list. */
export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" aria-hidden="true">
      <path d="M2 4h9v16H2z" className="fill-blue-600" />
      <path d="M13 4h9v16h-9z" className="fill-emerald-600" />
      <path d="M6 10h12v4H6z" className="fill-white" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-xl tracking-tight">
      <LogoMark />
      Macrum
    </span>
  )
}

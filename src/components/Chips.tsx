import Link from 'next/link'

export function Chips({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {children}
    </nav>
  )
}

export function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors ${
        active ? 'bg-felt text-night' : 'bg-dusk text-felt/80 hover:bg-ridge hover:text-felt'
      }`}
    >
      {children}
    </Link>
  )
}

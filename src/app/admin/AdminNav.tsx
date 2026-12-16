'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  ['/admin', 'Dashboard', 'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z'],
  ['/admin/films', 'Кино удирдах', 'M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4'],
  ['/admin/films/new', 'Кино нэмэх', 'M12 5v14M5 12h14'],
  ['/admin/import', 'Импортын төв', 'M12 3v12M7 10l5 5 5-5M4 20h16'],
  ['/admin/categories', 'Ангилал', 'M4 6h16M4 12h16M4 18h10'],
  ['/admin/users', 'Хэрэглэгчид', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6'],
  ['/admin/orders', 'Захиалга', 'M5 7h14l-1 14H6zM9 7a3 3 0 0 1 6 0'],
  ['/admin/payments', 'Төлбөр', 'M3 6h18v12H3zM3 10h18M7 15h4'],
  ['/admin/settings', 'Тохиргоо', 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'],
] as const

const ITEM = 'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors'

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export default function AdminNav() {
  const path = usePathname()
  const active = (href: string) =>
    href === '/admin/films' ? path.startsWith(href) && path !== '/admin/films/new' : path === href
  return (
    <nav
      aria-label="Админ цэс"
      className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto whitespace-nowrap px-4 lg:sticky lg:top-24 lg:mx-0 lg:w-56 lg:shrink-0 lg:flex-col lg:self-start lg:rounded-2xl lg:border lg:border-ridge/60 lg:bg-dusk/60 lg:p-3"
    >
      {LINKS.map(([href, label, d]) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? 'page' : undefined}
          className={`${ITEM} ${active(href) ? 'bg-flame text-white' : 'text-felt/75 hover:bg-ridge/60 hover:text-felt'}`}
        >
          <Icon d={d} />
          {label}
        </Link>
      ))}
      <form action="/auth/signout" method="post" className="lg:mt-3 lg:border-t lg:border-ridge/60 lg:pt-3">
        <button className={`${ITEM} w-full text-mist hover:bg-ridge/60 hover:text-ember`}>
          <Icon d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9" />
          Logout
        </button>
      </form>
    </nav>
  )
}

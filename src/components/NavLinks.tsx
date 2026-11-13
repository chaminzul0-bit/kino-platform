'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname()
  const links = [
    { href: '/', label: 'Нүүр', active: path === '/' },
    { href: '/browse', label: 'Бүх кино', active: path.startsWith('/browse') || path.startsWith('/film') },
    { href: '/pricing', label: 'Захиалга', active: path.startsWith('/pricing') },
    ...(isAdmin ? [{ href: '/admin', label: 'Админ', active: path.startsWith('/admin') }] : []),
  ]
  return (
    <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.active ? 'page' : undefined}
          className={`relative py-2 transition-colors ${l.active ? 'text-felt' : 'text-felt/65 hover:text-felt'}`}
        >
          {l.label}
          {l.active && <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-gold" />}
        </Link>
      ))}
    </nav>
  )
}

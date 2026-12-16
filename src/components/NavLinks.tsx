'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function NavLinks({ isAdmin, signedIn }: { isAdmin: boolean; signedIn: boolean }) {
  const path = usePathname()
  const links = [
    { href: '/', label: 'Нүүр', active: path === '/' },
    { href: '/browse', label: 'Бүх кино', active: path.startsWith('/browse') || path.startsWith('/film') },
    { href: '/prime', label: 'PRIME', active: path.startsWith('/prime') },
    { href: '/premium', label: 'PREMIUM', active: path.startsWith('/premium') || path.startsWith('/pricing') },
    ...(signedIn ? [{ href: '/library', label: 'Миний сан', active: path.startsWith('/library') }] : []),
    ...(isAdmin ? [{ href: '/admin', label: 'Админ', active: path.startsWith('/admin') }] : []),
  ]
  return (
    <>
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
    {/* Утсан дээр доод цэс */}
    <nav
      aria-label="Үндсэн цэс"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-ridge/60 bg-night/95 pb-[env(safe-area-inset-bottom)] text-center text-xs font-medium md:hidden"
    >
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.active ? 'page' : undefined}
          className={`flex min-h-14 flex-1 items-center justify-center ${l.active ? 'text-gold' : 'text-felt/65'}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
    </>
  )
}

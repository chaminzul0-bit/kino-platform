import Link from 'next/link'
import { getSession } from '@/lib/supabase/server'
import NavLinks from './NavLinks'

export default async function Header() {
  let signedIn = false
  let isAdmin = false
  let initial = ''
  try {
    const { user, profile } = await getSession()
    signedIn = !!user
    isAdmin = profile?.role === 'admin'
    initial = (profile?.display_name || user?.email || '?').charAt(0).toUpperCase()
  } catch {
    // Supabase тохируулаагүй үед толгой хэсэг харагдсаар байна
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-night/95 via-night/70 to-transparent">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:h-20 sm:px-10">
        <Link href="/" className="font-display text-lg font-extrabold tracking-tight text-felt sm:text-xl">
          ҮЗМЭР<span className="text-flame">.</span>
        </Link>

        <NavLinks isAdmin={isAdmin} signedIn={signedIn} />

        <div className="ml-auto flex items-center gap-3">
          <Link href="/search" aria-label="Кино хайх" className="grid h-10 w-10 place-items-center rounded-full text-felt hover:bg-felt/10">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
          </Link>
          {signedIn ? (
            <Link
              href="/profile"
              aria-label="Профайл"
              className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-flame to-gold font-display text-sm font-bold text-night ring-2 ring-night"
            >
              {initial}
            </Link>
          ) : (
            <Link href="/login" className="btn btn-primary !min-h-10 !px-5 text-sm">
              Нэвтрэх
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

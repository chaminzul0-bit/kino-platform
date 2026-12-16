import Link from 'next/link'
import FilmCard from '@/components/FilmCard'
import { FILM_PRICE, PLANS, formatMNT } from '@/lib/plans'
import { getSession } from '@/lib/supabase/server'

export const metadata = { title: 'PREMIUM', description: 'Захиалга эсвэл худалдан авалтаар үзэх, эрх нь баталгаажсан кинонууд.' }

export default async function PremiumPage() {
  const { supabase, user, profile } = await getSession()
  const { data: films, error } = await supabase
    .from('films')
    .select('id, slug, title, poster_url, genre, release_year, episodes(is_free)')
    .eq('is_published', true)
    .eq('in_premium', true)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)

  const until = profile?.subscribed_until ? new Date(profile.subscribed_until) : null
  const active = !!until && until > new Date()
  const date = until?.toLocaleDateString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">PREMIUM кино</h1>
      <p className="mt-2 max-w-prose text-sm text-mist">
        Багцтай бол бүгдийг үзнэ. Нэг киног {formatMNT(FILM_PRICE)}-өөс тусад нь худалдаж авч болно.
      </p>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/40 bg-gold/10 p-4 sm:p-5">
        <p role="status">
          <span className="block font-semibold">{active ? 'Таны Premium идэвхтэй' : until ? 'Таны Premium хугацаа дууссан' : 'Premium багц аваагүй байна'}</span>
          <span className="text-sm text-mist">
            {active ? `${date} хүртэл` : until ? `${date}-нд дууссан` : `1 сар ${formatMNT(PLANS.month.amount)}`}
          </span>
        </p>
        <div className="flex flex-wrap gap-3">
          {!user && <Link href="/login?next=/premium" className="btn btn-ghost">Нэвтрэх</Link>}
          <Link href="/pricing" className="btn btn-primary">{active ? 'Сунгах' : 'Багц сонгох'}</Link>
        </div>
      </section>

      {films.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
          {films.map((f) => (
            <FilmCard key={f.id} film={{ ...f, genre: [f.genre, f.release_year].filter(Boolean).join(' · ') }} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-ridge p-10 text-center">
          <p className="text-mist">PREMIUM санд одоогоор кино алга. Эрх нь баталгаажсан кино нэмэгдэхээр энд гарна.</p>
          <Link href="/prime" className="btn btn-ghost mt-4">Үнэгүй PRIME кино үзэх</Link>
        </div>
      )}
    </main>
  )
}

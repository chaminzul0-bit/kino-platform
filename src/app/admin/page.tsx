import Link from 'next/link'
import Poster from '@/components/Poster'
import { formatMNT } from '@/lib/plans'
import { requireAdmin } from './guard'

type Stats = Record<
  'films' | 'published' | 'premium' | 'free' | 'users' | 'subscribers' | 'orders' | 'orders_paid' | 'paid_total' | 'paid_month',
  number
>

export default async function Dashboard() {
  const { supabase } = await requireAdmin()
  const [{ data, error }, { data: recent }] = await Promise.all([
    supabase.rpc('admin_stats'),
    supabase
      .from('films')
      .select('id, title, poster_url, is_published, created_at, episodes(is_free)')
      .order('created_at', { ascending: false })
      .limit(6),
  ])
  if (error) throw new Error(error.message)
  const s = data as Stats

  const cards: [string, string | number, string, string][] = [
    ['Нийт кино', s.films, `${s.published} нийтлэгдсэн`, '/admin/films'],
    ['Нийт хэрэглэгч', s.users, `${s.subscribers} идэвхтэй захиалгатай`, '/admin/users'],
    ['Free кино', s.free, 'Бүгдэд нээлттэй', '/admin/films'],
    ['Premium кино', s.premium, 'Төлбөртэй', '/admin/films'],
    ['Нийт захиалга', s.orders, `${s.orders_paid} төлөгдсөн`, '/admin/orders'],
    ['Нийт төлбөр', formatMNT(s.paid_total), `Энэ сард ${formatMNT(s.paid_month)}`, '/admin/payments'],
  ]

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Dashboard</h1>
        <Link href="/admin/films/new" className="btn btn-primary">+ Кино нэмэх</Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-3">
        {cards.map(([label, value, note, href]) => (
          <Link key={label} href={href} className="rounded-2xl border border-ridge/60 bg-dusk/60 p-4 transition-colors hover:border-felt/40 hover:bg-dusk sm:p-5">
            <span className="block text-sm text-mist">{label}</span>
            <span className="mt-1 block font-display text-2xl font-bold sm:text-3xl">{value}</span>
            <span className="mt-1 block text-xs text-mist">{note}</span>
          </Link>
        ))}
      </div>

      <div className="mb-4 mt-10 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Сүүлд нэмэгдсэн кино</h2>
        <Link href="/admin/films" className="flex min-h-11 items-center text-sm text-mist hover:text-felt">Бүгдийг харах</Link>
      </div>
      {recent && recent.length > 0 ? (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {recent.map((f) => (
            <li key={f.id}>
              <Link href={`/admin/films/${f.id}`} className="group block">
                <div className="overflow-hidden rounded-md ring-1 ring-felt/10 transition group-hover:ring-2 group-hover:ring-felt/80">
                  <Poster title={f.title} src={f.poster_url} />
                </div>
                <span className="mt-2 block truncate text-sm font-semibold">{f.title}</span>
                <span className="block text-xs text-mist">
                  {f.episodes.some((e) => !e.is_free) ? 'Premium' : 'Free'} · {f.is_published ? 'Нийтлэгдсэн' : 'Нуусан'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-ridge p-10 text-center text-mist">Кино алга.</p>
      )}
    </main>
  )
}

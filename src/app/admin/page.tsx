import Link from 'next/link'
import Poster from '@/components/Poster'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'
import DailyChart, { byDay } from './DailyChart'
import { requireAdmin } from './guard'

const DAYS = 30
const currentTime = () => Date.now()

type Stats = Record<
  'films' | 'published' | 'premium' | 'free' | 'users' | 'subscribers' | 'orders' | 'orders_paid' | 'film_sales' | 'payments' | 'pay_pending' | 'pay_paid' | 'pay_failed' | 'paid_total' | 'paid_month',
  number
>

export default async function Dashboard() {
  const { supabase } = await requireAdmin()
  const now = currentTime()
  const since = new Date(now - DAYS * 86_400_000).toISOString()
  const [{ data, error }, { data: recent }, { data: latest }, { data: income }, { data: placed }, { data: joined }] = await Promise.all([
    supabase.rpc('admin_stats'),
    supabase
      .from('films')
      .select('id, title, poster_url, is_published, created_at, episodes(is_free)')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('orders')
      .select('id, plan, amount, status, films(title), profiles(display_name)')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.from('payments').select('paid_at, amount').eq('status', 'paid').gte('paid_at', since).order('paid_at', { ascending: false }),
    supabase.from('orders').select('created_at').gte('created_at', since).order('created_at', { ascending: false }),
    supabase.from('profiles').select('created_at').gte('created_at', since).order('created_at', { ascending: false }),
  ])
  if (error) throw new Error(error.message)
  const s = data as Stats

  const cards: [string, string | number, string, string][] = [
    ['Нийт кино', s.films, `${s.published} нийтлэгдсэн`, '/admin/films'],
    ['Нийт хэрэглэгч', s.users, `${s.subscribers} идэвхтэй захиалгатай`, '/admin/users'],
    ['Free кино', s.free, 'Бүгдэд нээлттэй', '/admin/films'],
    ['Premium кино', s.premium, 'Төлбөртэй', '/admin/films'],
    ['Premium хэрэглэгч', s.subscribers, 'Идэвхтэй багцтай', '/admin/users'],
    ['Нэг кино авалт', s.film_sales, 'Төлөгдсөн', '/admin/orders?status=paid'],
    ['Нийт орлого', formatMNT(s.paid_total), `Энэ сард ${formatMNT(s.paid_month)}`, '/admin/payments?status=paid'],
    ['Нийт захиалга', s.orders, `${s.orders_paid} төлөгдсөн`, '/admin/orders'],
    ['Нийт төлбөр', s.payments, 'Бүх төлөв', '/admin/payments'],
    ['Pending', s.pay_pending, 'Хүлээгдэж буй төлбөр', '/admin/payments?status=pending'],
    ['Paid', s.pay_paid, 'Төлөгдсөн төлбөр', '/admin/payments?status=paid'],
    ['Failed', s.pay_failed, 'Амжилтгүй төлбөр', '/admin/payments?status=failed'],
  ]

  const count = (n: number) => String(n)
  const daily = (rows: { created_at: string }[] | null) => byDay((rows ?? []).map((x) => ({ at: x.created_at, value: 1 })), DAYS, now)

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Dashboard</h1>
        <Link href="/admin/films/new" className="btn btn-primary">+ Кино нэмэх</Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([label, value, note, href]) => (
          <Link key={label} href={href} className="rounded-2xl border border-ridge/60 bg-dusk/60 p-4 transition-colors hover:border-felt/40 hover:bg-dusk sm:p-5">
            <span className="block text-sm text-mist">{label}</span>
            <span className="mt-1 block font-display text-2xl font-bold sm:text-3xl">{value}</span>
            <span className="mt-1 block text-xs text-mist">{note}</span>
          </Link>
        ))}
      </div>

      <h2 className="mb-4 mt-10 font-display text-lg font-bold">Сүүлийн {DAYS} хоног</h2>
      <div className="grid gap-3 xl:grid-cols-3">
        <DailyChart title="Орлого" format={formatMNT} data={byDay((income ?? []).map((p) => ({ at: p.paid_at, value: p.amount })), DAYS, now)} />
        <DailyChart title="Захиалга" format={count} data={daily(placed)} />
        <DailyChart title="Шинэ хэрэглэгч" format={count} data={daily(joined)} />
      </div>

      <div className="mb-4 mt-10 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Сүүлийн захиалгууд</h2>
        <Link href="/admin/orders" className="flex min-h-11 items-center text-sm text-mist hover:text-felt">Бүгдийг харах</Link>
      </div>
      {latest && latest.length > 0 ? (
        <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60 text-sm">
          {(latest as unknown as { id: string; plan: string | null; amount: number; status: 'paid' | 'pending' | 'failed'; films: { title: string } | null; profiles: { display_name: string | null } | null }[]).map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-3">
              <span>
                <span className="font-semibold">{o.films?.title ?? PLANS[o.plan as PlanKey]?.label ?? o.plan}</span>
                <span className="text-mist"> · {o.profiles?.display_name || '—'}</span>
              </span>
              <span>
                {formatMNT(o.amount)}{' '}
                <span className={o.status === 'paid' ? 'text-gold' : o.status === 'failed' ? 'text-ember' : 'text-mist'}>
                  {{ paid: 'Төлөгдсөн', pending: 'Хүлээгдэж буй', failed: 'Амжилтгүй' }[o.status]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-ridge p-10 text-center text-mist">Захиалга алга.</p>
      )}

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

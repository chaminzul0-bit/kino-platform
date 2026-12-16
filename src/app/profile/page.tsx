import Link from 'next/link'
import { redirect } from 'next/navigation'
import Accounts from './Accounts'
import { authMessage } from '@/lib/auth'
import { getAuthMethods } from '@/lib/auth-methods'
import { getSession } from '@/lib/supabase/server'
import { recheckPending } from '@/lib/payments'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'

export const metadata = { title: 'Профайл' }

const STATUS: Record<string, string> = { paid: 'Төлөгдсөн', pending: 'Хүлээгдэж буй', failed: 'Амжилтгүй' }

const fmt = (d: Date | string) =>
  new Date(d).toLocaleDateString('mn-MN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Ulaanbaatar' })

type Row = { id: string; amount: number; status: string; created_at: string }

export default async function ProfilePage({ searchParams }: PageProps<'/profile'>) {
  const { error } = await searchParams
  const { supabase, user, profile: before } = await getSession()
  if (!user) redirect('/login')

  await recheckPending(user.id).catch(() => {})
  const { data: fresh } = await supabase
    .from('profiles')
    .select('display_name, subscribed_until')
    .eq('id', user.id)
    .single()
  const profile = fresh ?? before

  const [{ data: subs }, { data: access }, { data: orderRows }, { data: payments }] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('id, plan, starts_at, expires_at')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString())
      .order('starts_at'),
    supabase
      .from('user_movie_access')
      .select('film_id, granted_at, films(slug, title)')
      .eq('user_id', user.id)
      .order('granted_at', { ascending: false }),
    supabase
      .from('orders')
      .select('id, plan, amount, status, created_at, films(title)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('payments')
      .select('id, amount, status, created_at, paid_at, orders(plan, films(title))')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ])
  type Item = { plan: string | null; films: { title: string } | null }
  const name = (o: Item | null) => PLANS[o?.plan as PlanKey]?.label ?? o?.films?.title ?? 'Кино'
  const orders = (orderRows ?? []) as unknown as (Item & Row)[]
  const pays = ((payments ?? []) as unknown as (Row & { paid_at: string | null; orders: Item | null })[]).map((p) => ({
    ...p,
    name: name(p.orders),
    note: p.paid_at ? `Төлсөн: ${fmt(p.paid_at)}` : fmt(p.created_at),
  }))
  const owned = (access ?? []) as unknown as { film_id: string; granted_at: string; films: { slug: string; title: string } | null }[]

  const until = profile?.subscribed_until ? new Date(profile.subscribed_until) : null
  const active = until && until > new Date()
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="font-display text-3xl font-bold">{profile?.display_name || 'Профайл'}</h1>
      <p className="mt-1 text-mist">{user.email || (user.phone && `+${user.phone}`)}</p>

      <section className={`mt-8 rounded-3xl border p-6 ${active ? 'border-gold/50 bg-gold/[0.07]' : 'border-ridge bg-dusk/50'}`}>
        <h2 className="text-sm text-mist">Premium эрх</h2>
        {active ? (
          <>
            <p className="mt-1 text-xl font-semibold">{fmt(until!)} хүртэл идэвхтэй</p>
            {subs && subs.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm text-mist">
                {subs.map((s) => (
                  <li key={s.id}>
                    {PLANS[s.plan as PlanKey]?.label ?? s.plan}: {fmt(s.starts_at)} – {fmt(s.expires_at)}
                  </li>
                ))}
              </ul>
            )}
            <Link href="/pricing" className="btn btn-ghost mt-4">
              Хугацаа сунгах
            </Link>
          </>
        ) : (
          <>
            <p className="mt-1 text-xl font-semibold">Идэвхтэй Premium эрх алга</p>
            <Link href="/pricing" className="btn btn-primary mt-4">
              Багц авах
            </Link>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 font-display text-lg font-bold">Худалдаж авсан кино</h2>
        {owned.length > 0 ? (
          <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60">
            {owned.map((o) => (
              <li key={o.film_id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <Link href={`/film/${o.films?.slug ?? ''}`} className="font-medium hover:text-gold">{o.films?.title ?? 'Кино'}</Link>
                <span className="text-mist">{fmt(o.granted_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mist">Худалдаж авсан кино алга.</p>
        )}
      </section>

      <History title="Захиалгын түүх" empty="Захиалга алга." rows={orders.map((o) => ({ ...o, name: name(o), note: fmt(o.created_at) }))} />
      <History title="Төлбөрийн түүх" empty="Төлбөр хийгдээгүй байна." rows={pays} />

      <Accounts
        methods={await getAuthMethods()}
        identities={user.identities ?? []}
        email={user.email || null}
        phone={user.phone || null}
        initialError={typeof error === 'string' ? authMessage(error) : null}
      />

      <form action="/auth/signout" method="post" className="mt-10">
        <button className="btn btn-ghost">Гарах</button>
      </form>
    </main>
  )
}

function History({ title, empty, rows }: { title: string; empty: string; rows: (Row & { name: string; note: string })[] }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-lg font-bold">{title}</h2>
      {rows.length > 0 ? (
        <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span>
                <span className="block font-medium">{r.name}</span>
                <span className="text-mist">{r.note}</span>
              </span>
              <span className="text-right">
                <span className="block">{formatMNT(r.amount)}</span>
                <span className={r.status === 'paid' ? 'text-gold' : r.status === 'failed' ? 'text-ember' : 'text-mist'}>
                  {STATUS[r.status]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-mist">{empty}</p>
      )}
    </section>
  )
}

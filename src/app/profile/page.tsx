import Link from 'next/link'
import { redirect } from 'next/navigation'
import Accounts from './Accounts'
import { authMessage } from '@/lib/auth'
import { getSession } from '@/lib/supabase/server'
import { recheckPending } from '@/lib/payments'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'

export const metadata = { title: 'Профайл' }

const STATUS: Record<string, string> = { paid: 'Төлөгдсөн', pending: 'Хүлээгдэж буй', failed: 'Амжилтгүй' }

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

  const { data: payments } = await supabase
    .from('payments')
    .select('id, plan, amount, status, created_at, orders(films(title))')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  const until = profile?.subscribed_until ? new Date(profile.subscribed_until) : null
  const active = until && until > new Date()
  const fmt = (d: Date | string) =>
    new Date(d).toLocaleDateString('mn-MN', { year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="font-display text-3xl font-bold">{profile?.display_name || 'Профайл'}</h1>
      <p className="mt-1 text-mist">{user.email || (user.phone && `+${user.phone}`)}</p>

      <section className={`mt-8 rounded-3xl border p-6 ${active ? 'border-gold/50 bg-gold/[0.07]' : 'border-ridge bg-dusk/50'}`}>
        <h2 className="text-sm text-mist">Захиалга</h2>
        {active ? (
          <p className="mt-1 text-xl font-semibold">{fmt(until!)} хүртэл идэвхтэй</p>
        ) : (
          <>
            <p className="mt-1 text-xl font-semibold">Идэвхтэй захиалга алга</p>
            <Link href="/pricing" className="btn btn-primary mt-4">
              Захиалга авах
            </Link>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 font-display text-lg font-bold">Төлбөрийн түүх</h2>
        {payments && payments.length > 0 ? (
          <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <span>
                  <span className="block font-medium">{PLANS[p.plan as PlanKey]?.label ??
                      (p.orders as unknown as { films: { title: string } | null } | null)?.films?.title ??
                      'Кино'}</span>
                  <span className="text-mist">{fmt(p.created_at)}</span>
                </span>
                <span className="text-right">
                  <span className="block">{formatMNT(p.amount)}</span>
                  <span className={p.status === 'paid' ? 'text-gold' : p.status === 'failed' ? 'text-ember' : 'text-mist'}>
                    {STATUS[p.status]}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mist">Төлбөр хийгдээгүй байна.</p>
        )}
      </section>

      <Accounts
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

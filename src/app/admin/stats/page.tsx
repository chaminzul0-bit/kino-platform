import { supabaseAdmin } from '@/lib/supabase/admin'
import { formatMNT } from '@/lib/plans'
import { requireAdmin } from '../guard'

export default async function StatsPage() {
  await requireAdmin()
  const admin = supabaseAdmin()
  const nowIso = new Date().toISOString()
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  const [users, subs, films, revenue] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }),
    admin.from('profiles').select('id', { count: 'exact', head: true }).gt('subscribed_until', nowIso),
    admin.from('films').select('id', { count: 'exact', head: true }).eq('is_published', true),
    admin.from('payments').select('amount').eq('status', 'paid').gte('paid_at', monthStart),
  ])
  const income = (revenue.data ?? []).reduce((s, p) => s + p.amount, 0)

  const stats = [
    ['Нийт хэрэглэгч', users.count ?? 0],
    ['Идэвхтэй захиалга', subs.count ?? 0],
    ['Нийтлэгдсэн кино', films.count ?? 0],
    ['Энэ сарын орлого', formatMNT(income)],
  ] as const

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">Статистик</h1>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ridge/60 bg-ridge/60 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-night p-5">
            <dt className="text-sm text-mist">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  )
}

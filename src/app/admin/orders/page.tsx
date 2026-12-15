import Link from 'next/link'
import { requireAdmin } from '../guard'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'

const STATUS = { paid: 'Төлөгдсөн', pending: 'Хүлээгдэж буй', failed: 'Амжилтгүй' } as const
const COLOR = { paid: 'text-gold', pending: 'text-mist', failed: 'text-ember' } as const
type Status = keyof typeof STATUS

/** Зөвхөн харах: төлбөрийн төлөвийг админ ч гараар өөрчлөх боломжгүй. */
export default async function OrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  const { supabase } = await requireAdmin()
  const { status } = await searchParams
  const filter = typeof status === 'string' && status in STATUS ? (status as Status) : null

  let query = supabase
    .from('orders')
    .select('id, plan, amount, status, created_at, films(title), profiles(display_name), payments(qpay_invoice_id)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (filter) query = query.eq('status', filter)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  const orders = data as unknown as {
    id: string
    plan: string | null
    amount: number
    status: Status
    created_at: string
    films: { title: string } | null
    profiles: { display_name: string | null } | null
    payments: { qpay_invoice_id: string | null } | null
  }[]

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">Захиалгууд</h1>
      <nav aria-label="Төлөв" className="mt-4 flex flex-wrap gap-2 text-sm">
        {[null, ...(Object.keys(STATUS) as Status[])].map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/orders?status=${s}` : '/admin/orders'}
            aria-current={filter === s ? 'true' : undefined}
            className={`flex min-h-11 items-center rounded-full px-4 ${filter === s ? 'bg-felt text-night' : 'bg-dusk text-felt/80'}`}
          >
            {s ? STATUS[s] : 'Бүгд'}
          </Link>
        ))}
      </nav>
      {orders.length > 0 ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-ridge/60">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-dusk text-mist">
              <tr>
                {['Огноо', 'Хэрэглэгч', 'Бүтээгдэхүүн', 'Дүн', 'Төлөв', 'Botxon ID'].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ridge/60">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 text-mist">
                    {new Date(o.created_at).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })}
                  </td>
                  <td className="px-4 py-3">{o.profiles?.display_name || '—'}</td>
                  <td className="px-4 py-3">{o.films?.title ?? PLANS[o.plan as PlanKey]?.label ?? o.plan}</td>
                  <td className="px-4 py-3">{formatMNT(o.amount)}</td>
                  <td className={`px-4 py-3 ${COLOR[o.status]}`}>{STATUS[o.status]}</td>
                  <td className="max-w-32 truncate px-4 py-3 text-xs text-mist">{o.payments?.qpay_invoice_id ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-ridge p-10 text-center text-mist">Захиалга алга.</p>
      )}
    </main>
  )
}

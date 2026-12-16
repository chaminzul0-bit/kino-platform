import Link from 'next/link'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'
import { requireAdmin } from '../guard'
import { recheckPayment } from '../actions'

type Row = {
  id: string
  amount: number
  status: 'pending' | 'paid' | 'failed'
  qpay_invoice_id: string | null
  created_at: string
  paid_at: string | null
  orders: { plan: string | null; films: { title: string } | null; profiles: { display_name: string | null } | null } | null
}

const STATUS = { paid: ['Төлөгдсөн', 'text-gold'], pending: ['Хүлээгдэж буй', 'text-mist'], failed: ['Амжилтгүй', 'text-ember'] } as const
const CHECKED: Record<string, string> = {
  paid: 'Төлбөр баталгаажиж, үзэх эрх олгогдлоо.',
  pending: 'Botxon дээр төлбөр хараахан ороогүй байна.',
  failed: 'Нэхэмжлэл амжилтгүй болсон байна.',
  not_found: 'Botxon дээр ийм нэхэмжлэл олдсонгүй.',
  error: 'Botxon-той холбогдож чадсангүй. Түлхүүрийн тохиргоогоо шалгана уу.',
}
const time = (s: string) => new Date(s).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })

export default async function PaymentsPage({ searchParams }: PageProps<'/admin/payments'>) {
  const { supabase } = await requireAdmin()
  const { checked, status } = await searchParams
  const filter = typeof status === 'string' && status in STATUS ? (status as Row['status']) : null
  let query = supabase
    .from('payments')
    .select('id, amount, status, qpay_invoice_id, created_at, paid_at, orders(plan, films(title), profiles(display_name))')
    .order('created_at', { ascending: false })
    .limit(200)
  if (filter) query = query.eq('status', filter)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  const payments = data as unknown as Row[]

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">Төлбөр</h1>
      <p className="mt-1 text-sm text-mist">Төлөвийг гараар солих боломжгүй. «Шалгах» товч Botxon-оос бодит төлөвийг авна.</p>
      {typeof checked === 'string' && CHECKED[checked] && (
        <p role="status" className="mt-4 rounded-xl border border-gold/50 bg-gold/10 p-3 text-sm">{CHECKED[checked]}</p>
      )}
      <nav aria-label="Төлөв" className="mt-4 flex flex-wrap gap-2 text-sm">
        {[null, ...(Object.keys(STATUS) as Row['status'][])].map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/payments?status=${s}` : '/admin/payments'}
            aria-current={filter === s ? 'true' : undefined}
            className={`flex min-h-11 items-center rounded-full px-4 ${filter === s ? 'bg-felt text-night' : 'bg-dusk text-felt/80'}`}
          >
            {s ? STATUS[s][0] : 'Бүгд'}
          </Link>
        ))}
      </nav>
      {payments.length > 0 ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-ridge/60">
          <table className="w-full min-w-[54rem] text-left text-sm">
            <thead className="bg-dusk text-mist">
              <tr>
                {['Үүсгэсэн', 'Хэрэглэгч', 'Бүтээгдэхүүн', 'Дүн', 'Төлөв', 'Төлсөн', 'Invoice ID', ''].map((h, i) => (
                  <th key={i} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ridge/60">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-mist">{time(p.created_at)}</td>
                  <td className="px-4 py-3">{p.orders?.profiles?.display_name || '—'}</td>
                  <td className="px-4 py-3">{p.orders?.films?.title ?? PLANS[p.orders?.plan as PlanKey]?.label ?? '—'}</td>
                  <td className="px-4 py-3">{formatMNT(p.amount)}</td>
                  <td className={`px-4 py-3 ${STATUS[p.status][1]}`}>{STATUS[p.status][0]}</td>
                  <td className="px-4 py-3 text-mist">{p.paid_at ? time(p.paid_at) : '—'}</td>
                  <td className="max-w-40 break-all px-4 py-3 text-xs text-mist">{p.qpay_invoice_id ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    {p.status === 'pending' && p.qpay_invoice_id && (
                      <form action={recheckPayment}>
                        <input type="hidden" name="payment_id" value={p.id} />
                        <button className="min-h-11 text-gold hover:underline">Шалгах</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-ridge p-10 text-center text-mist">Төлбөр алга.</p>
      )}
    </main>
  )
}

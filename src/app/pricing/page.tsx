'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PayInvoice, { requestInvoice, type Invoice } from '@/components/PayInvoice'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'

const PERKS = ['Бүх кино, бүх анги', 'Утас, компьютер дээр', 'Зогсоосон газраасаа үргэлжлүүлэх']

export default function PricingPage() {
  const router = useRouter()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [paid, setPaid] = useState(false)
  const [loading, setLoading] = useState<PlanKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  const buy = async (plan: PlanKey) => {
    setLoading(plan)
    setError(null)
    const result = await requestInvoice({ plan })
    setLoading(null)
    if (result === 'login') return router.push('/login?next=/pricing')
    if (result instanceof Error) return setError(result.message)
    setInvoice(result)
  }

  if (paid)
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold">Захиалга идэвхжлээ</h1>
        <p className="mt-3 text-mist">Одоо бүх ангийг үзэх боломжтой.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Кино үзэх
        </Link>
      </main>
    )

  if (invoice)
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <PayInvoice
          invoice={invoice}
          onPaid={() => setPaid(true)}
          onFailed={() => {
            setInvoice(null)
            setError('Нэхэмжлэл амжилтгүй боллоо. Дахин оролдоно уу.')
          }}
        />
      </main>
    )

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-8">
      <h1 className="max-w-xl font-display text-3xl font-extrabold leading-tight sm:text-5xl">
        Бүх кинонд нэг захиалга
      </h1>
      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-mist">
        {PERKS.map((p) => (
          <li key={p} className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> {p}
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {(Object.keys(PLANS) as PlanKey[]).map((key) => {
          const p = PLANS[key]
          const best = key === 'year'
          const monthly = Math.round(p.amount / (p.days / 30))
          return (
            <div
              key={key}
              className={`flex flex-col rounded-3xl border p-6 ${
                best ? 'border-gold bg-gold/[0.06]' : 'border-ridge bg-dusk/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{p.label}</h2>
                {best && (
                  <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-night">
                    {Math.round((1 - p.amount / (PLANS.month.amount * 12)) * 100)}% хямд
                  </span>
                )}
              </div>
              <p className="mt-4 font-display text-4xl font-extrabold">
                {formatMNT(p.amount)}
                <span className="ml-1 font-sans text-base font-normal text-mist">/ {p.unit}</span>
              </p>
              {best && <p className="mt-1 text-sm text-mist">Сард {formatMNT(monthly)} орчим</p>}
              <button
                onClick={() => buy(key)}
                disabled={loading !== null}
                className={`btn mt-6 w-full disabled:opacity-60 ${best ? 'btn-primary' : 'btn-ghost'}`}
              >
                {loading === key ? 'Нэхэмжлэл үүсгэж байна…' : 'QPay-ээр төлөх'}
              </button>
            </div>
          )
        })}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-ember">{error}</p>}
      <p className="mt-6 text-sm text-mist">Захиалга автоматаар сунгагдахгүй. Хугацаа дуусахад дахин төлнө.</p>
    </main>
  )
}

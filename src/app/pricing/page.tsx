'use client'
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PLANS, formatMNT, type PlanKey } from '@/lib/plans'

type Invoice = {
  paymentId: string
  qrImage: string | null // "data:image/png;base64,..." эсвэл null
  shortUrl: string | null
  urls: { name: string; logo: string; link: string }[]
}

const PERKS = ['Бүх кино, бүх анги', 'Монгол дуу оруулга, хадмал', 'Утас, компьютер дээр', 'Зогсоосон газраасаа үргэлжлүүлэх']

export default function PricingPage() {
  const router = useRouter()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [paid, setPaid] = useState(false)
  const [loading, setLoading] = useState<PlanKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  const buy = async (plan: PlanKey) => {
    setLoading(plan)
    setError(null)
    const res = await fetch('/api/qpay/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    }).catch(() => null)
    setLoading(null)
    if (res?.status === 401) return router.push('/login?next=/pricing')
    const json = await res?.json().catch(() => null)
    if (!res?.ok || !json) return setError(json?.error ?? 'Төлбөрийн нэхэмжлэл үүсгэж чадсангүй')
    setInvoice(json)
  }

  // 4 секунд тутамд сервероор дамжуулж Botxon-оос төлөв шалгах (webhook алдагдсан ч ажиллана)
  useEffect(() => {
    if (!invoice) return
    let stopped = false
    const started = Date.now()
    const timer = setInterval(async () => {
      if (stopped) return
      if (Date.now() - started > 20 * 60 * 1000) {
        clearInterval(timer) // 20 минутын дараа зогсооно
        setError('Төлбөр хүлээх хугацаа дууслаа. Төлсөн бол Профайл хуудсаа нээхэд захиалга баталгаажна.')
        return
      }
      const res = await fetch('/api/qpay/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: invoice.paymentId }),
      }).catch(() => null)
      const json = res?.ok ? await res.json() : null
      if (json?.status === 'paid') {
        stopped = true
        setPaid(true)
        clearInterval(timer)
      } else if (json?.status === 'failed') {
        stopped = true
        clearInterval(timer)
        setInvoice(null)
        setError('Нэхэмжлэл амжилтгүй боллоо. Дахин оролдоно уу.')
      }
    }, 4000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [invoice])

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
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        <h1 className="font-display text-2xl font-bold">QPay-ээр төлөх</h1>
        <p className="mt-2 text-mist">Банкны аппаараа QR кодыг уншуулна уу. Утсаараа орсон бол доороос банкаа сонгоно уу.</p>
        {invoice.qrImage ? (
          <img src={invoice.qrImage} alt="QPay QR код" className="mx-auto mt-6 w-64 rounded-2xl bg-white p-3" />
        ) : null}
        {invoice.shortUrl && (
          <a href={invoice.shortUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-4">
            QPay хуудсаар төлөх
          </a>
        )}
        <div className="mt-6 grid grid-cols-4 gap-3">
          {invoice.urls.map((u) => (
            <a key={u.name} href={u.link} className="flex flex-col items-center gap-1 text-[11px] text-mist">
              <img src={u.logo} alt="" className="h-12 w-12 rounded-xl" />
              {u.name}
            </a>
          ))}
        </div>
        <p className="mt-6 text-sm text-mist" aria-live="polite">
          {error ?? 'Төлбөр хүлээж байна… Төлөгдмөгц энэ хуудас автоматаар шинэчлэгдэнэ.'}
        </p>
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
      {error && <p className="mt-4 text-sm text-ember">{error}</p>}
      <p className="mt-6 text-sm text-mist">Захиалга автоматаар сунгагдахгүй. Хугацаа дуусахад дахин төлнө.</p>
    </main>
  )
}

'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PayInvoice, { requestInvoice, type Invoice } from '@/components/PayInvoice'
import Poster from '@/components/Poster'
import { FILM_PRICE, PLANS, formatMNT, type PlanKey } from '@/lib/plans'

export type SelectedFilm = { id: string; slug: string; title: string; poster_url: string | null; price: number }

const CARD = 'flex flex-col rounded-3xl border p-6'
const cheaper = (key: PlanKey) =>
  Math.round((1 - PLANS[key].amount / PLANS[key].days / (PLANS.month.amount / PLANS.month.days)) * 100)

export default function Plans({ film }: { film: SelectedFilm | null }) {
  const router = useRouter()
  const [invoice, setInvoice] = useState<(Invoice & { forFilm: boolean }) | null>(null)
  const [paid, setPaid] = useState(false)
  const [loading, setLoading] = useState<PlanKey | 'film' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const next = film ? `/film/${film.slug}` : '/browse?access=premium'

  // Амжилтын мэдэгдлийг харуулаад кино эсвэл Premium хэсэг рүү шилжүүлнэ
  useEffect(() => {
    if (!paid) return
    const timer = setTimeout(() => {
      router.push(next)
      router.refresh()
    }, 4000)
    return () => clearTimeout(timer)
  }, [paid, next, router])

  const buy = async (what: PlanKey | 'film') => {
    setLoading(what)
    setError(null)
    const result = await requestInvoice(what === 'film' ? { filmId: film!.id } : { plan: what })
    setLoading(null)
    if (result === 'login') {
      const here = film ? `/pricing?film=${film.slug}` : '/pricing'
      return router.push(`/login?next=${encodeURIComponent(here)}`)
    }
    if (result instanceof Error) return setError(result.message)
    setInvoice({ ...result, forFilm: what === 'film' })
  }

  if (paid)
    return (
      <div role="status" className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-3xl font-bold">Төлбөр баталгаажлаа</h1>
        <p className="mt-3 text-mist">
          {invoice?.forFilm ? `«${film?.title}» киног одоо үзэх боломжтой.` : 'Бүх Premium киног одоо үзэх боломжтой.'}
        </p>
        <Link href={next} className="btn btn-primary mt-6">
          {film ? 'Кино руу очих' : 'Premium кино үзэх'}
        </Link>
      </div>
    )

  if (invoice)
    return (
      <div className="mx-auto max-w-md">
        {invoice.forFilm && film && (
          <div className="mx-auto mb-6 w-28 overflow-hidden rounded-md">
            <Poster title={film.title} src={film.poster_url} />
          </div>
        )}
        <PayInvoice
          invoice={invoice}
          onPaid={() => setPaid(true)}
          onFailed={() => {
            setInvoice(null)
            setError('Нэхэмжлэл амжилтгүй боллоо. Дахин оролдоно уу.')
          }}
        />
        <button onClick={() => setInvoice(null)} className="btn btn-ghost mt-6 w-full">
          Буцах
        </button>
      </div>
    )

  return (
    <>
      <h1 className="max-w-2xl font-display text-3xl font-extrabold leading-tight sm:text-5xl">Premium кино үзэх</h1>
      <p className="mt-4 max-w-prose text-mist">
        Нэг киногоо худалдаж аваад үргэлж үзэх, эсвэл багц аваад бүх Premium киног үзээрэй. QPay-ээр төлнө.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <section className={`${CARD} ${film ? 'border-flame bg-flame/[0.07]' : 'border-ridge bg-dusk/50'}`}>
          <h2 className="text-lg font-semibold">Нэг кино</h2>
          <p className="mt-4 font-display text-3xl font-extrabold">{formatMNT(film?.price ?? FILM_PRICE)}</p>
          {film ? (
            <div className="mt-4 flex items-center gap-3">
              <div className="w-14 shrink-0 overflow-hidden rounded">
                <Poster title={film.title} src={film.poster_url} />
              </div>
              <p className="min-w-0 text-sm font-semibold">{film.title}</p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-mist">Зөвхөн сонгосон кино. Хугацаагүй.</p>
          )}
          <div className="mt-auto pt-6">
            {film ? (
              <button onClick={() => buy('film')} disabled={loading !== null} className="btn btn-primary w-full disabled:opacity-60">
                {loading === 'film' ? 'Үүсгэж байна…' : 'Киног авах'}
              </button>
            ) : (
              <Link href="/browse?access=premium" className="btn btn-ghost w-full">Кино сонгох</Link>
            )}
          </div>
        </section>

        {(Object.keys(PLANS) as PlanKey[]).map((key) => {
          const p = PLANS[key]
          const best = key === 'year'
          return (
            <section key={key} className={`${CARD} ${best ? 'border-gold bg-gold/[0.06]' : 'border-ridge bg-dusk/50'}`}>
              <div className="flex min-h-7 items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.unit}</h2>
                {key !== 'month' && (
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${best ? 'bg-gold text-night' : 'bg-ridge text-felt'}`}>
                    {cheaper(key)}% хямд
                  </span>
                )}
              </div>
              <p className="mt-4 font-display text-3xl font-extrabold">{formatMNT(p.amount)}</p>
              <p className="mt-2 text-sm text-mist">Бүх Premium кино, {p.days} хоног.</p>
              <div className="mt-auto pt-6">
                <button onClick={() => buy(key)} disabled={loading !== null} className={`btn w-full disabled:opacity-60 ${best ? 'btn-gold' : 'btn-ghost'}`}>
                  {loading === key ? 'Үүсгэж байна…' : 'Багц авах'}
                </button>
              </div>
            </section>
          )
        })}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-ember">{error}</p>}
      <p className="mt-6 text-sm text-mist">
        Багц автоматаар сунгагдахгүй. Хугацаа дуусахаас өмнө дахин авбал үлдсэн хоног дээр нэмэгдэнэ.
      </p>
    </>
  )
}

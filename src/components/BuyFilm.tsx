'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import PayInvoice, { requestInvoice, type Invoice } from './PayInvoice'
import { formatMNT } from '@/lib/plans'

export default function BuyFilm({ filmId, slug, price }: { filmId: string; slug: string; price: number }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [paid, setPaid] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const buy = async () => {
    setError('')
    setBusy(true)
    const result = await requestInvoice({ filmId })
    setBusy(false)
    if (result === 'login') return router.push(`/login?next=/film/${slug}`)
    if (result instanceof Error) return setError(result.message)
    setInvoice(result)
    dialog.current?.showModal()
  }

  return (
    <>
      <button onClick={buy} disabled={busy} className="btn btn-gold disabled:opacity-60">
        {busy ? 'Нэхэмжлэл үүсгэж байна…' : `${formatMNT(price)}-өөр авах`}
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-ember">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-label="Төлбөр төлөх"
        onClose={() => {
          setInvoice(null)
          if (paid) router.refresh()
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-ridge bg-dusk p-6 text-felt backdrop:bg-black/80"
      >
        {paid ? (
          <div role="status" className="py-6 text-center">
            <h2 className="font-display text-2xl font-bold">Төлбөр амжилттай</h2>
            <p className="mt-2 text-mist">Кино таны санд нэмэгдлээ.</p>
          </div>
        ) : (
          invoice && (
            <PayInvoice
              invoice={invoice}
              onPaid={() => setPaid(true)}
              onFailed={() => {
                setError('Нэхэмжлэл амжилтгүй боллоо. Дахин оролдоно уу.')
                dialog.current?.close()
              }}
            />
          )
        )}
        <button onClick={() => dialog.current?.close()} className="btn btn-ghost mt-4 w-full">
          {paid ? 'Кино үзэх' : 'Хаах'}
        </button>
      </dialog>
    </>
  )
}

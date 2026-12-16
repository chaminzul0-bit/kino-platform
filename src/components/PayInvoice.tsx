'use client'
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react'
import { formatMNT } from '@/lib/plans'

export type Invoice = {
  paymentId: string
  amount: number
  label: string
  qrImage: string | null // "data:image/png;base64,..." эсвэл null
  shortUrl: string | null
  urls: { name: string; logo: string; link: string }[]
}

/** Нэхэмжлэл үүсгэнэ. Нэвтрээгүй бол 'login', алдаа бол мессеж буцаана. */
export async function requestInvoice(body: { plan: string } | { filmId: string }): Promise<Invoice | 'login' | Error> {
  const res = await fetch('/api/qpay/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null)
  if (res?.status === 401) return 'login'
  const json = await res?.json().catch(() => null)
  if (!res?.ok || !json) return new Error(json?.error ?? 'Төлбөрийн нэхэмжлэл үүсгэж чадсангүй')
  return json
}

async function fetchStatus(paymentId: string): Promise<string | null> {
  const res = await fetch('/api/qpay/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentId }),
  }).catch(() => null)
  return res?.ok ? (await res.json()).status : null
}

type Props = { invoice: Invoice; onPaid: () => void; onFailed: () => void }

/** QR, банкны холбоосыг харуулж, төлөгдтөл сервероор дамжуулан төлөвийг шалгана (webhook-ийн нөөц). */
export default function PayInvoice({ invoice, onPaid, onFailed }: Props) {
  const [expired, setExpired] = useState(false)
  const [checking, setChecking] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    let stopped = false
    const started = Date.now()
    const timer = setInterval(async () => {
      if (Date.now() - started > 20 * 60 * 1000) {
        clearInterval(timer)
        setExpired(true)
        return
      }
      const status = await fetchStatus(invoice.paymentId)
      if (stopped || (status !== 'paid' && status !== 'failed')) return
      stopped = true
      clearInterval(timer)
      if (status === 'paid') onPaid()
      else onFailed()
    }, 4000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice.paymentId])

  const check = async () => {
    setChecking(true)
    setNote('')
    const status = await fetchStatus(invoice.paymentId)
    setChecking(false)
    if (status === 'paid') onPaid()
    else if (status === 'failed') onFailed()
    else setNote(status ? 'Төлбөр хараахан ороогүй байна.' : 'Шалгаж чадсангүй. Дахин оролдоно уу.')
  }

  return (
    <div className="text-center">
      <h2 className="font-display text-2xl font-bold">QPay-ээр төлөх</h2>
      <p className="mt-2 text-mist">{invoice.label}</p>
      <p className="font-display text-3xl font-extrabold">{formatMNT(invoice.amount)}</p>
      {invoice.qrImage ? (
        <img src={invoice.qrImage} alt="QPay QR код" className="mx-auto mt-5 w-60 rounded-2xl bg-white p-3" />
      ) : (
        <p className="mt-5 text-sm text-mist">QR зураг ирсэнгүй. Доорх холбоосоор төлнө үү.</p>
      )}
      {invoice.shortUrl && (
        <a href={invoice.shortUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-4">
          QPay хуудсаар төлөх
        </a>
      )}
      {invoice.urls.length > 0 && (
        <div className="mt-5 sm:hidden">
          <p className="text-sm text-mist">Эсвэл банкныхаа аппыг сонгоно уу</p>
          <div className="mt-3 grid grid-cols-4 gap-3">
            {invoice.urls.map((u) => (
              <a key={u.name} href={u.link} className="flex flex-col items-center gap-1 text-[11px] text-mist">
                <img src={u.logo} alt="" className="h-12 w-12 rounded-xl" />
                {u.name}
              </a>
            ))}
          </div>
        </div>
      )}
      <p role="status" className="mt-6 flex items-center justify-center gap-2 text-sm text-mist">
        {expired ? (
          'Хүлээх хугацаа дууслаа. Төлсөн бол «Төлбөр шалгах» дарна уу.'
        ) : (
          <>
            <span className="spinner" aria-hidden="true" /> Төлбөр хүлээгдэж байна…
          </>
        )}
      </p>
      <button onClick={check} disabled={checking} className="mt-2 min-h-11 text-sm font-semibold text-gold disabled:opacity-60">
        {checking ? 'Шалгаж байна…' : 'Төлбөр шалгах'}
      </button>
      {note && (
        <p role="status" className="text-sm text-mist">
          {note}
        </p>
      )}
    </div>
  )
}

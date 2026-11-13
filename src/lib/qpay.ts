import 'server-only'
import { PLANS } from './plans'

export { PLANS }
export type { PlanKey } from './plans'

const BASE = () => process.env.QPAY_BASE_URL!

async function getToken(): Promise<string> {
  const basic = Buffer.from(
    `${process.env.QPAY_USERNAME}:${process.env.QPAY_PASSWORD}`
  ).toString('base64')
  const res = await fetch(`${BASE()}/auth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}` },
  })
  if (!res.ok) throw new Error('QPay token авч чадсангүй')
  return (await res.json()).access_token
}

export type QPayInvoice = {
  invoice_id: string
  qr_image: string
  urls: { name: string; logo: string; link: string }[]
}

export async function createInvoice(paymentId: string, amount: number, description: string) {
  const token = await getToken()
  const res = await fetch(`${BASE()}/invoice`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_code: process.env.QPAY_INVOICE_CODE,
      sender_invoice_no: paymentId,
      invoice_receiver_code: 'terminal',
      invoice_description: description,
      amount,
      callback_url: `${process.env.SITE_URL}/api/qpay/callback?payment_id=${paymentId}`,
    }),
  })
  if (!res.ok) throw new Error('Invoice үүсгэж чадсангүй')
  return (await res.json()) as QPayInvoice
}

export async function paidAmount(invoiceId: string): Promise<number> {
  const token = await getToken()
  const res = await fetch(`${BASE()}/payment/check`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      object_type: 'INVOICE',
      object_id: invoiceId,
      offset: { page_number: 1, page_limit: 100 },
    }),
  })
  const json = await res.json()
  return Number(json.paid_amount ?? 0)
}

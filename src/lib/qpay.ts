import 'server-only'
import crypto from 'node:crypto'
import { PLANS } from './plans'

export { PLANS }
export type { PlanKey } from './plans'

// QPay нэхэмжлэлийг Botxon gateway-ээр дамжуулж үүсгэнэ.
// Мөнгө манай данс руу шууд орно; Botxon зөвхөн нэхэмжлэл үүсгэж, мэдэгдэл дамжуулна.
// Бүх дуудлага server-to-server — BOTXON_GATEWAY_KEY-г хэзээ ч браузерт бүү гарга.

const BASE = () => (process.env.BOTXON_GATEWAY_URL || 'https://botxon.chat').replace(/\/$/, '')

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${process.env.BOTXON_GATEWAY_KEY}`,
})

export const isGatewayConfigured = () => 
  Boolean(process.env.BOTXON_GATEWAY_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY)

export type GatewayInvoice = {
  id: string
  qrText: string
  qrImage: string | null // бэлэн "data:image/png;base64,..." эсвэл null
  shortUrl: string | null
  urls: { name: string; logo: string; link: string }[]
  amount: number
  orderRef: string
}

export type InvoiceStatus = {
  id: string
  status: 'paid' | 'pending' | 'failed'
  amount: number
  orderRef: string | null
  paidAt: string | null
}

const ERRORS: Record<number, string> = {
  401: 'Botxon API key буруу эсвэл тохируулагдаагүй байна',
  400: 'Нэхэмжлэлийн дүн буруу байна',
  429: 'Хэт олон нэхэмжлэл үүсгэлээ. Түр хүлээгээд дахин оролдоно уу',
  502: 'QPay дээр нэхэмжлэл үүсгэж чадсангүй. Дахин оролдоно уу',
}

/** orderRef = манай payments.id. Webhook дээр буцаж ирнэ. */
export async function createInvoice(paymentId: string, amount: number, description: string) {
  const res = await fetch(`${BASE()}/api/gateway/v1/invoices`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ amount, description, orderRef: paymentId }),
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(ERRORS[res.status] ?? `Нэхэмжлэл үүсгэж чадсангүй (${res.status})`)
  return (await res.json()) as GatewayInvoice
}

/** Төлбөрийн эцсийн үнэн. pending бол Botxon QPay-аас дахин шалгаж хариулна. */
export async function getInvoice(invoiceId: string): Promise<InvoiceStatus | null> {
  const res = await fetch(`${BASE()}/api/gateway/v1/invoices/${encodeURIComponent(invoiceId)}`, {
    headers: headers(),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Төлбөр шалгаж чадсангүй (${res.status})`)
  return (await res.json()) as InvoiceStatus
}

/** X-Botxon-Signature: sha256=<hmac(raw body)> — constant-time харьцуулалт. */
export function verifyWebhookSignature(raw: string, signature: string | null) {
  const secret = process.env.BOTXON_WEBHOOK_SECRET
  if (!secret || !signature) return false
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

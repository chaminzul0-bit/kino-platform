import 'server-only'
import { supabaseAdmin } from './supabase/admin'
import { PLANS, type PlanKey, getInvoice } from './qpay'

export type PaymentState = 'paid' | 'pending' | 'failed' | 'not_found'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (s: unknown): s is string => typeof s === 'string' && UUID.test(s)

/**
 * Төлбөрийг Botxon-оос (GET /invoices/{id}) баталгаажуулж, төлөгдсөн бол захиалгыг сунгана.
 * Webhook, polling хоёулаа үүнийг дууддаг. Олон удаа дуудсан ч зөвхөн нэг удаа сунгана.
 */
export async function confirmPayment(paymentId: string): Promise<PaymentState> {
  if (!isUuid(paymentId)) return 'not_found'

  const admin = supabaseAdmin()
  const { data: payment } = await admin.from('payments').select('*').eq('id', paymentId).maybeSingle()
  if (!payment || !payment.qpay_invoice_id) return 'not_found'
  if (payment.status === 'paid') return 'paid'
  if (payment.status === 'failed') return 'failed'

  // Webhook-д шууд итгэхгүй — gateway-ээс дахин шалгана
  const invoice = await getInvoice(payment.qpay_invoice_id)
  if (!invoice) return 'not_found'
  if (invoice.status === 'failed') {
    await admin.from('payments').update({ status: 'failed' }).eq('id', paymentId).eq('status', 'pending')
    return 'failed'
  }
  if (invoice.status !== 'paid') return 'pending'
  if (Number(invoice.amount) < payment.amount) return 'pending' // дутуу төлбөр

  // Давхар дуудлага ирвэл зөвхөн нэг нь pending → paid болгоно
  const now = new Date()
  const { data: claimed } = await admin
    .from('payments')
    .update({ status: 'paid', paid_at: invoice.paidAt ?? now.toISOString() })
    .eq('id', paymentId)
    .eq('status', 'pending')
    .select('id')
  if (!claimed?.length) return 'paid'

  // Захиалга сунгах: хүчинтэй бол дуусах огнооноос, үгүй бол өнөөдрөөс
  const { data: profile } = await admin
    .from('profiles')
    .select('subscribed_until')
    .eq('id', payment.user_id)
    .single()
  const current = profile?.subscribed_until ? new Date(profile.subscribed_until) : now
  const base = current > now ? current : now
  const days = PLANS[payment.plan as PlanKey].days
  const until = new Date(base.getTime() + days * 24 * 60 * 60 * 1000)

  await admin.from('profiles').update({ subscribed_until: until.toISOString() }).eq('id', payment.user_id)
  return 'paid'
}

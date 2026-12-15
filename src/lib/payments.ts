import 'server-only'
import { supabaseAdmin } from './supabase/admin'
import { PLANS, type PlanKey, getInvoice, isGatewayConfigured } from './qpay'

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

  // Төлөв + захиалгыг нэг transaction-д шинэчилнэ. Давхар дуудлага дахин сунгахгүй.
  const { error } = await admin.rpc('settle_payment', {
    p_payment_id: paymentId,
    p_days: PLANS[payment.plan as PlanKey].days,
    p_paid_at: invoice.paidAt,
  })
  if (error) throw new Error(error.message)
  return 'paid'
}

/** Webhook алдагдаж, хуудсаа хаасан хэрэглэгчийн сүүлийн төлбөрүүдийг дахин шалгана. */
export async function recheckPending(userId: string) {
  if (!isGatewayConfigured()) return
  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const { data } = await supabaseAdmin()
    .from('payments')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .not('qpay_invoice_id', 'is', null)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(3)
  await Promise.allSettled((data ?? []).map((p) => confirmPayment(p.id)))
}

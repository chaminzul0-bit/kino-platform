import 'server-only'
import { supabaseAdmin } from './supabase/admin'
import { getInvoice, isGatewayConfigured } from './qpay'

export type PaymentState = 'paid' | 'pending' | 'failed' | 'not_found'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (s: unknown): s is string => typeof s === 'string' && UUID.test(s)

/** Төлбөр, захиалгыг хамт амжилтгүй болгоно (зөвхөн pending үед). */
export async function failPayment(paymentId: string) {
  const admin = supabaseAdmin()
  const { data } = await admin
    .from('payments')
    .update({ status: 'failed' })
    .eq('id', paymentId)
    .eq('status', 'pending')
    .select('order_id')
    .maybeSingle()
  if (data?.order_id)
    await admin.from('orders').update({ status: 'failed' }).eq('id', data.order_id).eq('status', 'pending')
}

/**
 * Төлбөрийг Botxon-оос (GET /invoices/{id}) баталгаажуулж, төлөгдсөн бол эрх олгоно.
 * Webhook, polling хоёулаа үүнийг дууддаг. Олон удаа дуудсан ч эрх нэг л удаа олгогдоно.
 */
export async function confirmPayment(paymentId: string): Promise<PaymentState> {
  if (!isUuid(paymentId)) return 'not_found'

  const admin = supabaseAdmin()
  const { data: payment, error: readError } = await admin
    .from('payments')
    .select('id, amount, status, qpay_invoice_id')
    .eq('id', paymentId)
    .maybeSingle()
  if (readError) throw new Error(readError.message)
  if (!payment || !payment.qpay_invoice_id) return 'not_found'
  if (payment.status === 'paid') return 'paid'

  // Webhook-д шууд итгэхгүй: эцсийн үнэн нь gateway
  const invoice = await getInvoice(payment.qpay_invoice_id)
  if (!invoice) return 'not_found'
  if (invoice.status === 'failed') {
    await failPayment(paymentId)
    return 'failed'
  }
  if (invoice.status !== 'paid') return payment.status as PaymentState
  if (Number(invoice.amount) !== payment.amount || (invoice.orderRef && invoice.orderRef !== payment.id)) {
    console.error('botxon invoice does not match payment', payment.id)
    return payment.status as PaymentState
  }

  // payment + order + үзэх эрх нэг transaction-д. Давхар дуудлага юу ч өөрчлөхгүй.
  const { error } = await admin.rpc('settle_order_payment', {
    p_payment_id: payment.id,
    p_amount: payment.amount,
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

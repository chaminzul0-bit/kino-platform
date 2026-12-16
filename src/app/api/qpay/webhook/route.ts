import { NextResponse, after } from 'next/server'
import { verifyWebhookSignature } from '@/lib/qpay'
import { confirmPayment, isUuid } from '@/lib/payments'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const maxDuration = 30

// Заавар: https://botxon.chat/gateway/docs — webhook нэг л удаа ирнэ, 8 секундын дотор 2xx хүлээнэ.
// Botxon-д бүртгэх URL: {SITE_URL}/api/qpay/webhook
export async function POST(req: Request) {
  const raw = await req.text() // гарын үсгийг raw body дээр шалгана — JSON.parse-аас ӨМНӨ
  if (!verifyWebhookSignature(raw, req.headers.get('x-botxon-signature'))) {
    return new NextResponse('bad signature', { status: 401 })
  }

  let evt: { event?: string; orderRef?: string; invoiceId?: string; amount?: number }
  try {
    evt = JSON.parse(raw)
  } catch {
    return new NextResponse('bad json', { status: 400 })
  }
  if (evt?.event !== 'invoice.paid') return NextResponse.json({ ok: true })

  // orderRef, invoiceId, amount-ийг өөрийн баазтай тулгана
  const paymentId = evt.orderRef
  if (!isUuid(paymentId)) return new NextResponse('unknown order', { status: 404 })
  const { data: payment, error } = await supabaseAdmin()
    .from('payments')
    .select('amount, status, qpay_invoice_id')
    .eq('id', paymentId)
    .maybeSingle()
  if (error) return new NextResponse('db error', { status: 503 })
  if (!payment) return new NextResponse('unknown order', { status: 404 })
  if (Number(evt.amount) !== payment.amount || evt.invoiceId !== payment.qpay_invoice_id) {
    console.error('botxon webhook mismatch', paymentId)
    return new NextResponse('mismatch', { status: 400 })
  }

  // Давхар webhook: эрх аль хэдийн олгогдсон
  if (payment.status === 'paid') return NextResponse.json({ ok: true })

  // Хариуг шууд буцаагаад, GET /invoices/{id}-ээр баталгаажуулж эрх олгохыг дараа нь гүйцээнэ.
  // Энэ алхам алдвал хэрэглэгчийн хуудасны polling болон Профайл/Миний сан дахь шалгалт нөөцөлнө.
  after(() => confirmPayment(paymentId).catch((e) => console.error('botxon webhook confirm failed', e)))
  return NextResponse.json({ ok: true })
}

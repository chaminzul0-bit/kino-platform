import { NextResponse } from 'next/server'
import { verifyWebhookSignature } from '@/lib/qpay'
import { confirmPayment } from '@/lib/payments'

// Botxon төлбөр төлөгдмөгц энд POST хийнэ (нэг л удаа, 8 секундын дотор 2xx хүлээнэ).
// Botxon-д бүртгэх URL: {SITE_URL}/api/qpay/webhook
export async function POST(req: Request) {
  const raw = await req.text() // гарын үсгийг raw body дээр шалгана — JSON.parse-аас ӨМНӨ
  if (!verifyWebhookSignature(raw, req.headers.get('x-botxon-signature'))) {
    return new NextResponse('bad signature', { status: 401 })
  }

  let evt: { event?: string; orderRef?: string; invoiceId?: string }
  try {
    evt = JSON.parse(raw)
  } catch {
    return new NextResponse('bad json', { status: 400 })
  }

  if (evt.event === 'invoice.paid' && evt.orderRef) {
    try {
      // Дүн, төлөвийг GET /invoices/{id}-ээр дахин шалгаад захиалга сунгана
      await confirmPayment(evt.orderRef)
    } catch (e) {
      // Алдаа гарсан ч 200 буцаана — хэрэглэгчийн хуудасны polling нөөцөөр баталгаажуулна
      console.error('botxon webhook confirm failed', e)
    }
  }
  return NextResponse.json({ ok: true })
}

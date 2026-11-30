import { NextResponse } from 'next/server'
import { confirmPayment } from '@/lib/payments'

// Хуучин QPay callback-ийн хаяг. Одоо Botxon webhook (/api/qpay/webhook) ашиглана.
// Энэ хаяг руу ирсэн дуудлага ч Botxon-оос шалгаж баталгаажуулдаг тул аюулгүй.
async function handler(req: Request) {
  const paymentId = new URL(req.url).searchParams.get('payment_id')
  if (!paymentId) return new NextResponse('missing', { status: 400 })
  const state = await confirmPayment(paymentId).catch(() => 'pending' as const)
  if (state === 'not_found') return new NextResponse('not found', { status: 404 })
  return new NextResponse(state === 'paid' ? 'SUCCESS' : 'NOT PAID')
}

export { handler as GET, handler as POST }

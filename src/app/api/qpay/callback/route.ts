import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { PLANS, type PlanKey, paidAmount } from '@/lib/qpay'

async function handler(req: Request) {
  const paymentId = new URL(req.url).searchParams.get('payment_id')
  if (!paymentId) return new NextResponse('missing', { status: 400 })

  const admin = supabaseAdmin()
  const { data: payment } = await admin.from('payments').select('*').eq('id', paymentId).single()
  if (!payment || !payment.qpay_invoice_id) return new NextResponse('not found', { status: 404 })
  if (payment.status === 'paid') return new NextResponse('SUCCESS') // давхар сунгахгүй

  // QPay-ээс дахин шалгах (callback-д шууд итгэхгүй)
  const paid = await paidAmount(payment.qpay_invoice_id)
  if (paid < payment.amount) return new NextResponse('NOT PAID')

  // Давхар callback ирвэл зөвхөн нэг нь pending → paid болгоно
  const now = new Date()
  const { data: claimed } = await admin
    .from('payments')
    .update({ status: 'paid', paid_at: now.toISOString() })
    .eq('id', paymentId)
    .eq('status', 'pending')
    .select('id')
  if (!claimed?.length) return new NextResponse('SUCCESS')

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

  return new NextResponse('SUCCESS')
}

export { handler as GET, handler as POST }

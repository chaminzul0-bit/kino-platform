import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { PLANS, type PlanKey, createInvoice, isGatewayConfigured } from '@/lib/qpay'

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 })

  const { plan } = (await req.json().catch(() => ({}))) as { plan?: PlanKey }
  const p = plan && Object.hasOwn(PLANS, plan) ? PLANS[plan] : null
  if (!p) return NextResponse.json({ error: 'Багц буруу' }, { status: 400 })

  if (!isGatewayConfigured()) {
    return NextResponse.json(
      { error: 'Төлбөрийн систем хараахан тохируулагдаагүй байна. Түр хугацаанд дансаар шилжүүлж, админд мэдэгдэнэ үү.' },
      { status: 503 }
    )
  }

  // 1. Төлбөрийн мөр үүсгэх (үнийг сервер тогтооно, браузерээс авахгүй)
  const admin = supabaseAdmin()
  const { count } = await admin
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString())
  if ((count ?? 0) >= 5)
    return NextResponse.json({ error: 'Хэт олон нэхэмжлэл үүсгэлээ. 10 минутын дараа дахин оролдоно уу.' }, { status: 429 })

  const { data: payment, error } = await admin
    .from('payments')
    .insert({ user_id: user.id, plan, amount: p.amount })
    .select('id')
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // 2. Botxon gateway-ээр QPay нэхэмжлэл (qpay_invoice_id баганад Botxon-ий invoice id хадгална)
  try {
    const invoice = await createInvoice(payment.id, p.amount, p.label)
    const { error: saveError } = await admin
      .from('payments')
      .update({ qpay_invoice_id: invoice.id })
      .eq('id', payment.id)
    // Холбоос хадгалагдаагүй бол төлбөрийг баталгаажуулах боломжгүй тул QR харуулахгүй
    if (saveError) throw new Error('Нэхэмжлэл хадгалж чадсангүй. Дахин оролдоно уу.')
    return NextResponse.json({
      paymentId: payment.id,
      qrImage: invoice.qrImage,
      shortUrl: invoice.shortUrl,
      urls: invoice.urls ?? [],
    })
  } catch (e) {
    await admin.from('payments').update({ status: 'failed' }).eq('id', payment.id)
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}

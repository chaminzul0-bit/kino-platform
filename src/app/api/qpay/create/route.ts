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

  const { plan } = (await req.json()) as { plan: PlanKey }
  const p = PLANS[plan]
  if (!p) return NextResponse.json({ error: 'Багц буруу' }, { status: 400 })

  if (!isGatewayConfigured()) {
    return NextResponse.json(
      { error: 'Төлбөрийн систем хараахан тохируулагдаагүй байна. Түр хугацаанд дансаар шилжүүлж, админд мэдэгдэнэ үү.' },
      { status: 503 }
    )
  }

  // 1. Төлбөрийн мөр үүсгэх (үнийг сервер тогтооно, браузерээс авахгүй)
  const admin = supabaseAdmin()
  const { data: payment, error } = await admin
    .from('payments')
    .insert({ user_id: user.id, plan, amount: p.amount })
    .select('id')
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // 2. Botxon gateway-ээр QPay нэхэмжлэл (qpay_invoice_id баганад Botxon-ий invoice id хадгална)
  try {
    const invoice = await createInvoice(payment.id, p.amount, p.label)
    await admin.from('payments').update({ qpay_invoice_id: invoice.id }).eq('id', payment.id)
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

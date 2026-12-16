import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { filmPrice } from '@/lib/plans'
import { territoryAllows } from '@/lib/territory'
import { PLANS, type PlanKey, createInvoice, isGatewayConfigured } from '@/lib/qpay'
import { failPayment, isUuid } from '@/lib/payments'
import { qrDataUrl } from '@/lib/qr'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Body: { filmId } — нэг кино, эсвэл { plan } — хугацаат багц. Үнийг зөвхөн сервер тогтооно. */
export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return fail('login', 401)

  const { plan, filmId } = (await req.json().catch(() => ({}))) as { plan?: PlanKey; filmId?: string }

  let order: { film_id?: string; plan?: string; days?: number; amount: number }
  let label: string
  if (filmId !== undefined) {
    if (!isUuid(filmId)) return fail('Кино буруу', 400)
    const [{ data: film }, { data: owned }] = await Promise.all([
      supabase.from('films').select('id, title, price, territory, episodes(is_free)').eq('id', filmId).eq('is_published', true).maybeSingle(),
      supabase.from('user_movie_access').select('film_id').eq('user_id', user.id).eq('film_id', filmId).maybeSingle(),
    ])
    if (!film?.episodes.some((e) => !e.is_free)) return fail('Энэ киног худалдаж авах боломжгүй байна.', 404)
    if (owned) return fail('Та энэ киног аль хэдийн худалдаж авсан байна.', 409)
    if (!territoryAllows(film.territory, req.headers)) return fail('Энэ киног таны байгаа улсад үзүүлэх эрхгүй байна.', 451)
    order = { film_id: film.id, amount: filmPrice(film) }
    label = film.title
  } else if (plan && Object.hasOwn(PLANS, plan)) {
    const p = PLANS[plan]
    order = { plan, days: p.days, amount: p.amount }
    label = p.label
  } else return fail('Багц буруу', 400)

  if (!isGatewayConfigured()) return fail('Төлбөрийн систем хараахан тохируулагдаагүй байна.', 503)

  const admin = supabaseAdmin()
  const { count } = await admin
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString())
  if ((count ?? 0) >= 5) return fail('Хэт олон нэхэмжлэл үүсгэлээ. 10 минутын дараа дахин оролдоно уу.', 429)

  // 1. Захиалга, түүний төлбөрийн мөр
  const { data: created, error: orderError } = await admin
    .from('orders')
    .insert({ user_id: user.id, ...order })
    .select('id')
    .single()
  if (orderError) {
    console.error('order insert failed', orderError.message)
    return fail('Захиалга үүсгэж чадсангүй. Дахин оролдоно уу.', 500)
  }
  const { data: payment, error } = await admin
    .from('payments')
    .insert({ user_id: user.id, order_id: created.id, plan: order.plan ?? null, amount: order.amount })
    .select('id')
    .single()
  if (error) {
    console.error('payment insert failed', error.message)
    await admin.from('orders').update({ status: 'failed' }).eq('id', created.id)
    return fail('Захиалга үүсгэж чадсангүй. Дахин оролдоно уу.', 500)
  }

  // 2. Botxon нэхэмжлэл (orderRef = payments.id, qpay_invoice_id баганад Botxon-ий invoice id)
  try {
    const invoice = await createInvoice(payment.id, order.amount, label)
    const { error: saveError } = await admin
      .from('payments')
      .update({ qpay_invoice_id: invoice.id })
      .eq('id', payment.id)
    // Холбоос хадгалагдаагүй бол төлбөрийг баталгаажуулах боломжгүй тул QR харуулахгүй
    if (saveError) throw new Error('Нэхэмжлэл хадгалж чадсангүй. Дахин оролдоно уу.')
    return NextResponse.json({
      paymentId: payment.id,
      amount: order.amount,
      label,
      qrImage: await qrDataUrl(invoice),
      shortUrl: invoice.shortUrl,
      urls: invoice.urls ?? [],
    })
  } catch (e) {
    await failPayment(payment.id)
    return fail((e as Error).message, 502)
  }
}

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { confirmPayment, isUuid } from '@/lib/payments'

// Polling — webhook алдагдсан ч үнийн хуудас эндээс төлбөрийг баталгаажуулна.
export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 })

  const { paymentId } = (await req.json().catch(() => ({}))) as { paymentId?: string }
  if (!isUuid(paymentId)) return NextResponse.json({ error: 'bad id' }, { status: 400 })

  // Зөвхөн өөрийн төлбөрийг шалгана
  const { data: payment } = await supabaseAdmin()
    .from('payments')
    .select('user_id')
    .eq('id', paymentId)
    .maybeSingle()
  if (!payment || payment.user_id !== user.id) {
    return NextResponse.json({ error: 'not found' }, { status: 404 })
  }

  try {
    return NextResponse.json({ status: await confirmPayment(paymentId) })
  } catch {
    return NextResponse.json({ status: 'pending' })
  }
}

import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { safeNext } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

// OAuth, имэйл баталгаажуулах, нууц үг сэргээх линк бүгд энд ирнэ.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const supabase = await createClient()
  const code = searchParams.get('code')

  let failed = searchParams.get('error_code') ?? searchParams.get('error')
  let recovery = false
  if (!failed && !code) failed = 'link'
  if (!failed && code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) failed = 'link'
    const type = (data as { redirectType?: string | null } | null)?.redirectType
    recovery = type?.toLowerCase().includes('recovery') ?? false
  }

  if (failed) {
    // Нэвтэрсэн хэрэглэгч данс холбож байгаад алдаа гарвал профайл дээр нь харуулна
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return NextResponse.redirect(`${origin}${user ? '/profile' : '/login'}?error=${encodeURIComponent(failed)}`)
  }
  if (recovery) return NextResponse.redirect(`${origin}/reset-password`)

  // Нэвтрэхээс өмнө үзэж байсан хуудас руу буцаана
  const cookieStore = await cookies()
  const next = safeNext(cookieStore.get('auth_next')?.value)
  cookieStore.delete('auth_next')
  return NextResponse.redirect(new URL(next, origin))
}

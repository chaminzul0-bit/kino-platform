import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const supabase = await createClient()
  const { error } = code ? await supabase.auth.exchangeCodeForSession(code) : { error: true }
  if (error) return NextResponse.redirect(`${origin}/login?error=link`)

  // Нэвтрэхээс өмнө үзэж байсан хуудас руу буцаана (зөвхөн өөрийн сайтын зам)
  const cookieStore = await cookies()
  const next = new URL(cookieStore.get('auth_next')?.value ?? '/', origin)
  cookieStore.delete('auth_next')
  return NextResponse.redirect(next.origin === origin ? next : `${origin}/`)
}

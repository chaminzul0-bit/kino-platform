import { createClient } from '@/lib/supabase/client'
import type { OAuthProvider } from './auth'

export const callbackUrl = () => `${location.origin}/auth/callback`

/** Callback-аас буцах хуудсыг санана. Redirect URL-д query нэмбэл Supabase-ийн зөвшөөрсөн жагсаалттай таарахгүй. */
export function rememberNext(next: string) {
  const secure = location.protocol === 'https:' ? '; secure' : ''
  document.cookie = `auth_next=${encodeURIComponent(next)}; path=/; max-age=3600; samesite=lax${secure}`
}

/** Идэвхжээгүй provider руу шилжвэл хэрэглэгч түүхий алдаа хардаг тул урьдчилж шалгана. */
export async function providerEnabled(name: OAuthProvider | 'phone') {
  const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
  })
    .then((r) => r.json())
    .catch(() => null)
  return settings?.external?.[name] !== false
}

/** Амжилттай бол хөтөч provider руу шилжинэ. Алдаа гарвал кодыг нь буцаана. */
export async function startOAuth(provider: OAuthProvider, next: string, link = false) {
  if (!(await providerEnabled(provider))) return 'provider_disabled'
  rememberNext(next)
  const auth = createClient().auth
  const args = { provider, options: { redirectTo: callbackUrl() } }
  const { error } = link ? await auth.linkIdentity(args) : await auth.signInWithOAuth(args)
  return error ? (error.code ?? 'unknown') : null
}

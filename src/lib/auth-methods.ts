import 'server-only'

export type AuthMethods = { google: boolean; facebook: boolean; phone: boolean }

/** Supabase дээр асаалттай нэвтрэх аргууд. Асаамагц 1 минутын дотор товч нь өөрөө гарч ирнэ. */
export async function getAuthMethods(): Promise<AuthMethods> {
  const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(5_000),
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  const on = (name: string) => settings?.external?.[name] === true
  return { google: on('google'), facebook: on('facebook'), phone: on('phone') }
}

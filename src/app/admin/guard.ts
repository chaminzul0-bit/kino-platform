import 'server-only'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/supabase/server'

/** Хуудас бүрт дуудна. Жинхэнэ хамгаалалт нь Supabase RLS (is_admin()). */
export async function requireAdmin() {
  const session = await getSession()
  if (!session.user) redirect('/login')
  if (session.profile?.role !== 'admin') redirect('/')
  return session
}

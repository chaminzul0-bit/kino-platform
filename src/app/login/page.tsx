import { redirect } from 'next/navigation'
import { authMessage, safeNext } from '@/lib/auth'
import { getAuthMethods } from '@/lib/auth-methods'
import { getSession } from '@/lib/supabase/server'
import LoginForm from './LoginForm'

export const metadata = { title: 'Нэвтрэх' }

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const sp = await searchParams
  const next = safeNext(sp.next)
  const { user } = await getSession()
  if (user) redirect(next)
  return (
    <LoginForm
      next={next}
      methods={await getAuthMethods()}
      initialMode={sp.mode === 'register' ? 'register' : 'login'}
      initialError={typeof sp.error === 'string' ? authMessage(sp.error) : null}
    />
  )
}

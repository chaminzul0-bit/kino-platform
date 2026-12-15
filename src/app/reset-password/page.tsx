import { redirect } from 'next/navigation'
import { getSession } from '@/lib/supabase/server'
import ResetForm from './ResetForm'

export const metadata = { title: 'Шинэ нууц үг' }

export default async function ResetPasswordPage() {
  const { user } = await getSession()
  if (!user) redirect('/login?next=/reset-password')
  return <ResetForm email={user.email ?? ''} />
}

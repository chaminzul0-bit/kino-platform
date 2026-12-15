'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { MIN_PASSWORD, authMessage } from '@/lib/auth'

export default function ResetForm({ email }: { email: string }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'done'>('idle')
  const [error, setError] = useState('')

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== repeat) return setError('Нууц үг хоорондоо таарахгүй байна.')
    setError('')
    setState('saving')
    const auth = createClient().auth
    const { error } = await auth.updateUser({ password })
    if (error) {
      setState('idle')
      return setError(authMessage(error.code))
    }
    await auth.signOut({ scope: 'others' }) // бусад төхөөрөмжөөс гаргана
    setState('done')
  }

  if (state === 'done')
    return (
      <main role="status" className="mx-auto max-w-sm px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold">Нууц үг солигдлоо</h1>
        <p className="mt-3 text-mist">Одоо имэйл, шинэ нууц үгээрээ нэвтэрч болно.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Кино үзэх
        </Link>
      </main>
    )

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl font-bold">Шинэ нууц үг</h1>
      <p className="mt-2 break-words text-mist">{email}</p>
      <form onSubmit={save} className="mt-6 space-y-3">
        <input type="email" value={email} autoComplete="username" readOnly hidden />
        <label className="block">
          <span className="mb-1 block text-sm">
            Шинэ нууц үг <span className="text-mist">(дор хаяж {MIN_PASSWORD} тэмдэгт)</span>
          </span>
          <input
            type="password"
            required
            minLength={MIN_PASSWORD}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            className="field"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm">Дахин бичих</span>
          <input
            type="password"
            required
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            autoComplete="new-password"
            className="field"
          />
        </label>
        <button disabled={state === 'saving'} className="btn btn-primary w-full disabled:opacity-60">
          {state === 'saving' ? 'Хадгалж байна…' : 'Хадгалах'}
        </button>
        {error && (
          <p role="alert" className="text-sm text-ember">
            {error}
          </p>
        )}
      </form>
    </main>
  )
}

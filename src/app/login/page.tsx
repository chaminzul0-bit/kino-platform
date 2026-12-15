'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const next = params.get('next')
    if (next?.startsWith('/'))
      document.cookie = `auth_next=${encodeURIComponent(next)}; path=/; max-age=3600; samesite=lax`
    if (params.get('error')) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice('Нэвтрэх линк хүчингүй эсвэл хугацаа нь дууссан байна. Линкийг хүсэлт илгээсэн хөтөч дээрээ нээнэ үү, эсвэл шинэ линк аваарай.')
    }
  }, [])

  const loginWithGoogle = async () => {
    setNotice('')
    // Supabase дээр Google идэвхгүй бол алдааны хуудас руу үсрэхээс сэргийлнэ
    const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    })
      .then((r) => r.json())
      .catch(() => null)
    if (settings?.external?.google === false)
      return setNotice('Google нэвтрэлт түр ажиллахгүй байна. Доор имэйлээрээ нэвтэрнэ үү.')
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback` },
    })
  }

  const loginWithEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setState('sending')
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    })
    if (error) {
      setState('error')
      setMessage(error.message)
    } else setState('sent')
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl font-bold">Нэвтрэх</h1>
      <p className="mt-2 text-mist">Нууц үг хэрэггүй. Google эсвэл имэйлээрээ нэвтэрнэ.</p>

      {notice && (
        <p role="alert" className="mt-6 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{notice}</p>
      )}

      <button onClick={loginWithGoogle} className="btn mt-8 w-full bg-felt text-night hover:bg-white">
        <GoogleIcon /> Google-ээр нэвтрэх
      </button>

      <div className="my-6 flex items-center gap-3 text-xs text-mist">
        <span className="h-px flex-1 bg-ridge" /> эсвэл <span className="h-px flex-1 bg-ridge" />
      </div>

      {state === 'sent' ? (
        <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm">
          <p className="font-semibold">Имэйлээ шалгана уу.</p>
          <p className="mt-1 text-mist">
            <span className="text-felt">{email}</span> хаяг руу нэвтрэх линк илгээлээ. Линк дээр дарахад нэвтэрнэ.
          </p>
        </div>
      ) : (
        <form onSubmit={loginWithEmail} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm">Имэйл</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="bat@gmail.com"
              className="field"
              autoComplete="email"
            />
          </label>
          <button disabled={state === 'sending'} className="btn btn-primary w-full disabled:opacity-60">
            {state === 'sending' ? 'Илгээж байна…' : 'Нэвтрэх линк авах'}
          </button>
          {state === 'error' && (
            <p className="text-sm text-ember">Линк илгээж чадсангүй: {message}. Имэйлээ шалгаад дахин оролдоно уу.</p>
          )}
        </form>
      )}
    </main>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  )
}

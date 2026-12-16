'use client'
import { useState } from 'react'
import PhoneOtp from '@/components/PhoneOtp'
import { createClient } from '@/lib/supabase/client'
import { MIN_PASSWORD, PROVIDERS, authMessage, type OAuthProvider } from '@/lib/auth'
import type { AuthMethods } from '@/lib/auth-methods'
import { callbackUrl, rememberNext, startOAuth } from '@/lib/auth-client'

type Mode = 'login' | 'register' | 'forgot' | 'magic'

const TEXT: Record<Mode, { title: string; submit: string }> = {
  login: { title: 'Нэвтрэх', submit: 'Нэвтрэх' },
  register: { title: 'Бүртгүүлэх', submit: 'Бүртгүүлэх' },
  forgot: { title: 'Нууц үг сэргээх', submit: 'Сэргээх линк авах' },
  magic: { title: 'Линкээр нэвтрэх', submit: 'Нэвтрэх линк авах' },
}

type Props = { next: string; methods: AuthMethods; initialMode: Mode; initialError: string | null }

export default function LoginForm({ next, methods, initialMode, initialError }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [method, setMethod] = useState<'email' | 'phone'>('email')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState(initialError)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [sent, setSent] = useState<string | null>(null)

  const change = (m: Mode) => {
    setMode(m)
    setError(null)
    setSent(null)
    setUnconfirmed(false)
    setPassword('')
  }

  // Бүтэн ачаалж, толгой хэсэг болон серверийн хуудсуудад шинэ session-ийг харуулна
  const done = () => location.assign(next)

  const oauth = async (provider: OAuthProvider) => {
    setError(null)
    setBusy(provider)
    const code = await startOAuth(provider, next)
    if (code) {
      setBusy(null)
      setError(authMessage(code))
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setUnconfirmed(false)
    setBusy('form')
    rememberNext(next)
    const auth = createClient().auth

    if (mode === 'login') {
      const { error } = await auth.signInWithPassword({ email, password })
      if (!error) return done()
      setUnconfirmed(error.code === 'email_not_confirmed')
      setError(authMessage(error.code))
    } else if (mode === 'register') {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { emailRedirectTo: callbackUrl(), data: { full_name: name.trim() || undefined } },
      })
      if (data.session) return done()
      if (error) setError(authMessage(error.code))
      // Имэйл бүртгэлтэй эсэхийг задруулахгүйн тулд хоёр тохиолдолд ижил мессеж
      else
        setSent(
          'Баталгаажуулах линк илгээлээ. Имэйл ирэхгүй бол та өмнө нь бүртгүүлсэн байж магадгүй. Нэвтрэх эсвэл нууц үгээ сэргээгээрэй.'
        )
    } else if (mode === 'forgot') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callbackUrl() })
      if (error) setError(authMessage(error.code))
      else setSent('Хэрэв ийм бүртгэл байвал нууц үг сэргээх линк очно. Линкийг энэ хөтөч дээрээ нээгээрэй.')
    } else {
      const { error } = await auth.signInWithOtp({ email, options: { emailRedirectTo: callbackUrl() } })
      if (error) setError(authMessage(error.code))
      else setSent('Нэвтрэх линк илгээлээ. Линкийг энэ хөтөч дээрээ нээгээрэй.')
    }
    setBusy(null)
  }

  const resend = async () => {
    setBusy('resend')
    rememberNext(next)
    const { error } = await createClient().auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: callbackUrl() },
    })
    setBusy(null)
    setUnconfirmed(false)
    if (error) return setError(authMessage(error.code))
    setError(null)
    setSent('Баталгаажуулах линкийг дахин илгээлээ.')
  }

  const main = mode === 'login' || mode === 'register'
  const oauths = (Object.keys(PROVIDERS) as OAuthProvider[]).filter((p) => methods[p])

  return (
    <main className="mx-auto max-w-sm px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-bold">{TEXT[mode].title}</h1>

      {main && (
        <>
          <p className="mt-2 text-mist">
            {mode === 'login' ? 'Бүртгэлгүй юу? ' : 'Бүртгэлтэй юу? '}
            <button
              onClick={() => change(mode === 'login' ? 'register' : 'login')}
              className="min-h-11 font-semibold text-gold hover:underline"
            >
              {mode === 'login' ? 'Бүртгүүлэх' : 'Нэвтрэх'}
            </button>
          </p>
          <div className="mt-6 space-y-3">
            {oauths.map((p) => (
              <button
                key={p}
                onClick={() => oauth(p)}
                disabled={busy !== null}
                className={`btn w-full disabled:opacity-60 ${
                  p === 'google' ? 'bg-felt text-night hover:bg-white' : 'btn-ghost'
                }`}
              >
                {p === 'google' ? <GoogleIcon /> : <FacebookIcon />}
                {busy === p ? 'Шилжүүлж байна…' : `${PROVIDERS[p]}-ээр үргэлжлүүлэх`}
              </button>
            ))}
          </div>
          {oauths.length > 0 && (
            <div className="my-6 flex items-center gap-3 text-xs text-mist">
              <span className="h-px flex-1 bg-ridge" /> эсвэл <span className="h-px flex-1 bg-ridge" />
            </div>
          )}
          {methods.phone && <div role="group" aria-label="Нэвтрэх арга" className="mb-5 flex gap-2">
            {(['email', 'phone'] as const).map((m) => (
              <button
                key={m}
                aria-pressed={method === m}
                onClick={() => {
                  setMethod(m)
                  setError(null)
                  setSent(null)
                }}
                className={`min-h-11 flex-1 rounded-full text-sm font-medium ${
                  method === m ? 'bg-gold text-night' : 'bg-dusk text-felt/80'
                }`}
              >
                {m === 'email' ? 'Имэйл' : 'Утас'}
              </button>
            ))}
          </div>}
        </>
      )}

      {error && (
        <div role="alert" className="my-4 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">
          {error}
          {unconfirmed && (
            <button
              onClick={resend}
              disabled={busy !== null}
              className="block min-h-11 font-semibold text-gold hover:underline"
            >
              {busy === 'resend' ? 'Илгээж байна…' : 'Линк дахин илгээх'}
            </button>
          )}
        </div>
      )}

      {main && method === 'phone' ? (
        <PhoneOtp mode="login" onDone={done} />
      ) : sent ? (
        <div role="status" className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm">
          <p className="font-semibold">Имэйлээ шалгана уу.</p>
          <p className="mt-1 break-words">{email}</p>
          <p className="mt-1 text-mist">{sent}</p>
        </div>
      ) : (
        <form onSubmit={submit} className={`space-y-3 ${main ? '' : 'mt-6'}`}>
          {mode === 'register' && (
            <label className="block">
              <span className="mb-1 block text-sm">Нэр</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="name"
                className="field"
              />
            </label>
          )}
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
          {main && (
            <label className="block">
              <span className="mb-1 block text-sm">
                Нууц үг
                {mode === 'register' && <span className="text-mist"> (дор хаяж {MIN_PASSWORD} тэмдэгт)</span>}
              </span>
              <input
                type="password"
                required
                minLength={mode === 'register' ? MIN_PASSWORD : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          <button disabled={busy !== null} className="btn btn-primary w-full disabled:opacity-60">
            {busy === 'form' ? 'Түр хүлээнэ үү…' : TEXT[mode].submit}
          </button>
        </form>
      )}

      {mode === 'login' && method === 'email' && !sent && (
        <div className="mt-3 flex justify-between text-sm text-mist">
          <button onClick={() => change('forgot')} className="min-h-11 hover:text-felt">
            Нууц үг мартсан
          </button>
          <button onClick={() => change('magic')} className="min-h-11 hover:text-felt">
            Линкээр нэвтрэх
          </button>
        </div>
      )}
      {(!main || sent) && (
        <button onClick={() => change('login')} className="mt-3 min-h-11 text-sm text-gold hover:underline">
          Нэвтрэх хэсэг рүү буцах
        </button>
      )}
    </main>
  )
}

function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"
      />
    </svg>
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

'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { authMessage, normalizePhone } from '@/lib/auth'
import { providerEnabled } from '@/lib/auth-client'

/** SMS код илгээж баталгаажуулна. mode="link" бол нэвтэрсэн бүртгэлд дугаар нэмнэ. */
export default function PhoneOtp({ mode, onDone }: { mode: 'login' | 'link'; onDone: () => void }) {
  const [input, setInput] = useState('')
  const [phone, setPhone] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const send = async () => {
    const to = normalizePhone(input)
    if (!to) return setError('Утасны дугаар буруу байна. Жишээ: 99112233')
    setError('')
    setBusy(true)
    const auth = createClient().auth
    let failed: string | null = null
    if (!(await providerEnabled('phone'))) failed = 'phone_provider_disabled'
    else {
      const { error } = mode === 'link' ? await auth.updateUser({ phone: to }) : await auth.signInWithOtp({ phone: to })
      if (error) failed = error.code ?? 'unknown'
    }
    setBusy(false)
    if (failed) return setError(authMessage(failed))
    setPhone(to)
    setWait(60)
  }

  const verify = async () => {
    if (!phone) return
    setError('')
    setBusy(true)
    const { error } = await createClient().auth.verifyOtp({
      phone,
      token: code,
      type: mode === 'link' ? 'phone_change' : 'sms',
    })
    if (error) {
      setBusy(false)
      return setError(authMessage(error.code))
    }
    onDone()
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (phone) verify()
        else send()
      }}
      className="space-y-3"
    >
      {phone ? (
        <>
          <p role="status" className="text-sm text-mist">
            <span className="text-felt">{phone}</span> дугаар руу код илгээлээ.
          </p>
          <label className="block">
            <span className="mb-1 block text-sm">SMS код</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              autoComplete="one-time-code"
              minLength={6}
              maxLength={10}
              required
              autoFocus
              className="field text-center text-lg tracking-[0.4em]"
            />
          </label>
        </>
      ) : (
        <label className="block">
          <span className="mb-1 block text-sm">Утасны дугаар</span>
          <input
            type="tel"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="tel"
            placeholder="99112233"
            required
            className="field"
          />
        </label>
      )}
      <button disabled={busy} className="btn btn-primary w-full disabled:opacity-60">
        {busy ? 'Түр хүлээнэ үү…' : phone ? 'Баталгаажуулах' : 'Код авах'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-ember">
          {error}
        </p>
      )}
      {phone && (
        <div className="flex justify-between text-sm">
          <button
            type="button"
            onClick={() => {
              setPhone(null)
              setCode('')
              setError('')
            }}
            className="min-h-11 text-mist hover:text-felt"
          >
            Дугаар солих
          </button>
          <button type="button" onClick={send} disabled={busy || wait > 0} className="min-h-11 text-gold disabled:text-mist">
            {wait > 0 ? `Дахин илгээх (${wait})` : 'Дахин илгээх'}
          </button>
        </div>
      )}
    </form>
  )
}

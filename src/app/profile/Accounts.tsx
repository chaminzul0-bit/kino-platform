'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { UserIdentity } from '@supabase/supabase-js'
import PhoneOtp from '@/components/PhoneOtp'
import { createClient } from '@/lib/supabase/client'
import { PROVIDERS, authMessage, type OAuthProvider } from '@/lib/auth'
import type { AuthMethods } from '@/lib/auth-methods'
import { startOAuth } from '@/lib/auth-client'

type Props = {
  methods: AuthMethods
  identities: UserIdentity[]
  email: string | null
  phone: string | null
  initialError: string | null
}

/** Нэг хэрэглэгч олон аргаар нэвтрэхэд захиалга нь нэг бүртгэл дээр үлдэнэ. */
export default function Accounts({ methods, identities, email, phone, initialError }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState(initialError)
  const [addPhone, setAddPhone] = useState(false)

  const link = async (p: OAuthProvider) => {
    setError(null)
    setBusy(p)
    const code = await startOAuth(p, '/profile', true)
    if (code) {
      setBusy(null)
      setError(authMessage(code))
    }
  }

  const unlink = async (identity: UserIdentity) => {
    if (!confirm('Энэ нэвтрэх аргыг салгах уу?')) return
    setError(null)
    setBusy(identity.provider)
    const { error } = await createClient().auth.unlinkIdentity(identity)
    setBusy(null)
    if (error) return setError(authMessage(error.code))
    router.refresh()
  }

  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-lg font-bold">Нэвтрэх аргууд</h2>
      {error && (
        <p role="alert" className="mb-3 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">
          {error}
        </p>
      )}
      <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60 text-sm">
        {(Object.keys(PROVIDERS) as OAuthProvider[]).filter((p) => methods[p] || identities.some((i) => i.provider === p)).map((p) => {
          const identity = identities.find((i) => i.provider === p)
          return (
            <li key={p} className="flex min-h-14 items-center justify-between gap-4 px-4">
              <span>{PROVIDERS[p]}</span>
              {!identity ? (
                <button onClick={() => link(p)} disabled={busy !== null} className="min-h-11 text-gold disabled:opacity-60">
                  {busy === p ? 'Түр хүлээнэ үү…' : 'Холбох'}
                </button>
              ) : identities.length > 1 ? (
                <button
                  onClick={() => unlink(identity)}
                  disabled={busy !== null}
                  className="min-h-11 text-mist hover:text-ember disabled:opacity-60"
                >
                  {busy === p ? 'Түр хүлээнэ үү…' : 'Салгах'}
                </button>
              ) : (
                <span className="text-mist">Холбогдсон</span>
              )}
            </li>
          )
        })}
        {(phone || methods.phone) && <li className="px-4">
          <div className="flex min-h-14 items-center justify-between gap-4">
            <span>Утас</span>
            {phone ? (
              <span className="text-mist">+{phone}</span>
            ) : (
              <button onClick={() => setAddPhone(!addPhone)} aria-expanded={addPhone} className="min-h-11 text-gold">
                {addPhone ? 'Болих' : 'Нэмэх'}
              </button>
            )}
          </div>
          {addPhone && !phone && (
            <div className="pb-4">
              <PhoneOtp
                mode="link"
                onDone={() => {
                  setAddPhone(false)
                  router.refresh()
                }}
              />
            </div>
          )}
        </li>}
        {email && (
          <li className="flex min-h-14 items-center justify-between gap-4 px-4">
            <span>Нууц үг</span>
            <Link href="/reset-password" className="flex min-h-11 items-center text-gold">
              Тохируулах
            </Link>
          </li>
        )}
      </ul>
    </section>
  )
}

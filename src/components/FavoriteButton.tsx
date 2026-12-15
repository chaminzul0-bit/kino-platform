'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Props = { filmId: string; slug: string; initial: boolean; signedIn: boolean }

export default function FavoriteButton({ filmId, slug, initial, signedIn }: Props) {
  const router = useRouter()
  const [on, setOn] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  const toggle = async () => {
    if (!signedIn) return router.push(`/login?next=/film/${slug}`)
    setBusy(true)
    setError(false)
    const table = createClient().from('favorites')
    // user_id-г бааз auth.uid()-ээр бөглөнө; RLS зөвхөн өөрийн мөрийг зөвшөөрнө
    const { error } = on ? await table.delete().eq('film_id', filmId) : await table.insert({ film_id: filmId })
    setBusy(false)
    if (error && error.code !== '23505') return setError(true)
    setOn(!on)
  }

  return (
    <>
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={on}
        aria-label="Дуртай кинонд нэмэх"
        className={`btn-round ${on ? '!border-flame text-flame' : ''}`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2z" strokeLinejoin="round" />
        </svg>
      </button>
      {error && (
        <p role="alert" className="text-sm text-ember">
          Хадгалж чадсангүй. Дахин оролдоно уу.
        </p>
      )}
    </>
  )
}

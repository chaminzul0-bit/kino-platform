'use client'
import Hls from 'hls.js'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import LockIcon from './LockIcon'
import { useEffect, useRef, useState } from 'react'
import { filmPrice, formatMNT } from '@/lib/plans'
import { createClient } from '@/lib/supabase/client'

type Props = {
  episodeId: string
  startAt?: number
  subtitleUrl?: string | null
  film: { slug: string; price: number | null }
  nextId?: string
  onTested?: () => void // админ: видео 5 секунд үнэхээр тоглосон
}

export default function Player({ episodeId, startAt = 0, subtitleUrl, film, nextId, onTested }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // 1. Линк аваад тоглуулах
  useEffect(() => {
    const video = ref.current
    if (!video) return
    let hls: Hls | undefined
    let cancelled = false

    fetch(`/api/video-token?episodeId=${episodeId}`)
      .then((r) => r.json())
      .then(({ src, error }) => {
        if (cancelled) return
        if (!src) return setError(error ?? 'video')
        video.addEventListener(
          'loadedmetadata',
          () => {
            if (startAt > 0 && startAt < video.duration - 5) video.currentTime = startAt
          },
          { once: true }
        )
        const isHls = src.includes('.m3u8')
        if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
          video.addEventListener('error', () => !cancelled && setError('video'), { once: true })
          video.src = src // MP4, эсвэл iPhone/Safari-ийн HLS
        } else if (Hls.isSupported()) {
          hls = new Hls()
          let recovered = false
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (!data.fatal || cancelled) return
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
              recovered = true
              hls?.recoverMediaError()
            } else setError('video')
          })
          hls.loadSource(src)
          hls.attachMedia(video)
        } else setError('unsupported')
      })
      .catch(() => !cancelled && setError('video'))
    return () => {
      cancelled = true
      hls?.destroy()
    }
  }, [episodeId, startAt])

  const played = useRef({ at: 0, total: 0 })
  const onTime = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const { at, total } = played.current
    const step = e.currentTarget.currentTime - at
    const sum = total + (step > 0 && step < 1 ? step : 0) // гүйлгэснийг тооцохгүй
    played.current = { at: e.currentTarget.currentTime, total: sum }
    if (total < 5 && sum >= 5) onTested?.()
  }

  // 2. Үзсэн газрыг 10 секунд тутамд хадгалах
  useEffect(() => {
    const supabase = createClient()
    const save = async () => {
      const video = ref.current
      if (!video || video.currentTime < 1) return
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('watch_progress').upsert({
        user_id: user.id,
        episode_id: episodeId,
        seconds: Math.floor(video.currentTime),
        updated_at: new Date().toISOString(),
      })
    }
    const timer = setInterval(() => {
      if (ref.current && !ref.current.paused) save()
    }, 10_000)
    const video = ref.current
    video?.addEventListener('pause', save)
    return () => {
      clearInterval(timer)
      video?.removeEventListener('pause', save)
    }
  }, [episodeId])

  if (error) return <Gate reason={error} episodeId={episodeId} film={film} />

  return (
    <div className="relative aspect-video w-full bg-black">
      <video
        ref={ref}
        controls
        playsInline
        crossOrigin="anonymous"
        className="h-full w-full"
        onLoadedMetadata={() => setLoading(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onTimeUpdate={onTested && onTime}
        onEnded={() => nextId && router.push(`/watch/${nextId}`)}
      >
        {subtitleUrl && <track kind="subtitles" src={subtitleUrl} srcLang="mn" label="Монгол" default />}
      </video>
      {loading && (
        <div role="status" aria-label="Видео ачаалж байна" className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="spinner !h-10 !w-10" />
        </div>
      )}
    </div>
  )
}

function Gate({ reason, episodeId, film }: { reason: string; episodeId: string; film: Props['film'] }) {
  const content: Record<string, { title: string; body: string; href?: string; cta?: string }> = {
    login: {
      title: 'Энэ ангийг үзэхийн тулд нэвтэрнэ үү',
      body: 'Энэ бол Premium анги. Нэвтэрсний дараа худалдаж авсан эсвэл захиалгатай бол үзнэ.',
      href: `/login?next=/watch/${episodeId}`,
      cta: 'Нэвтрэх',
    },
    subscribe: {
      title: 'Premium анги',
      body: `Энэ киног ${formatMNT(filmPrice(film))}-өөр худалдаж аваад, эсвэл Premium багцаар үзнэ.`,
      href: `/pricing?film=${film.slug}`,
      cta: 'Төлбөрийн сонголт',
    },
    territory: {
      title: 'Таны байгаа улсад үзэх боломжгүй',
      body: 'Энэ киноны лиценз таны байршилд үзүүлэхийг зөвшөөрөөгүй.',
      href: '/browse',
      cta: 'Бусад кино',
    },
  }
  const c = content[reason] ?? {
    title: 'Видео ачаалж чадсангүй',
    body: 'Интернэт холболтоо шалгаад хуудсаа дахин ачаална уу. Асуудал үргэлжилбэл бидэнд мэдэгдээрэй.',
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-dusk px-6 text-center">
      {['login', 'subscribe'].includes(reason) && <LockIcon className="h-8 w-8 text-gold" />}
      <p className="font-display text-lg font-bold sm:text-2xl">{c.title}</p>
      <p className="max-w-md text-sm text-mist">{c.body}</p>
      {c.href && (
        <Link href={c.href} className="btn btn-primary mt-2">
          {c.cta}
        </Link>
      )}
      {!c.href && (
        <button onClick={() => location.reload()} className="btn btn-ghost mt-2">
          Дахин оролдох
        </button>
      )}
    </div>
  )
}

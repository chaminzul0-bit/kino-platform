'use client'
import Hls from 'hls.js'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Props = { episodeId: string; startAt?: number; subtitleUrl?: string | null }

export default function Player({ episodeId, startAt = 0, subtitleUrl }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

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

  if (error) return <Gate reason={error} />

  return (
    <video
      ref={ref}
      controls
      playsInline
      crossOrigin="anonymous"
      className="aspect-video w-full bg-black"
    >
      {subtitleUrl && <track kind="subtitles" src={subtitleUrl} srcLang="mn" label="Монгол" default />}
    </video>
  )
}

function Gate({ reason }: { reason: string }) {
  const content: Record<string, { title: string; body: string; href?: string; cta?: string }> = {
    login: {
      title: 'Энэ ангийг үзэхийн тулд нэвтэрнэ үү',
      body: 'Нэвтэрсний дараа захиалгаар бүх ангийг үзэх боломжтой.',
      href: '/login',
      cta: 'Нэвтрэх',
    },
    subscribe: {
      title: 'Энэ анги захиалгатай хэрэглэгчдэд нээлттэй',
      body: 'Сарын эсвэл жилийн захиалга аваад бүх ангийг үзээрэй. QPay-ээр төлнө.',
      href: '/pricing',
      cta: 'Захиалга авах',
    },
  }
  const c = content[reason] ?? {
    title: 'Видео ачаалж чадсангүй',
    body: 'Интернэт холболтоо шалгаад хуудсаа дахин ачаална уу. Асуудал үргэлжилбэл бидэнд мэдэгдээрэй.',
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-dusk px-6 text-center">
      <p className="font-display text-lg font-bold sm:text-2xl">{c.title}</p>
      <p className="max-w-md text-sm text-mist">{c.body}</p>
      {c.href && (
        <Link href={c.href} className="btn btn-primary mt-2">
          {c.cta}
        </Link>
      )}
    </div>
  )
}

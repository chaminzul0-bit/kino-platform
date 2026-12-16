'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Player from '@/components/Player'
import type { Episode } from '@/lib/types'
import { checkFile, uploadFile, uploadTus } from '@/lib/upload'
import ArchiveSearch, { mb } from '../../import/ArchiveSearch'
import {
  attachStorageVideo,
  importArchiveVideo,
  makeThumbnail,
  markPlayback,
  prepareStorageUpload,
  refreshVideo,
  startCloudflareUpload,
} from '../../import/actions'

type Props = {
  film: { id: string; slug: string; title: string; price: number | null; original_title: string | null; rights_verified: boolean }
  episodes: Episode[]
  cloudflare: boolean
}
const STATUS = { uploading: 'Байршуулж байна', processing: 'Хөрвүүлж байна', ready: 'Видео бэлэн', failed: 'Амжилтгүй' }
const SUPABASE_MAX = 50 * 1024 * 1024

/** Файлын үргэлжлэх хугацааг браузераар уншина. */
const readDuration = (file: File) =>
  new Promise<number | null>((resolve) => {
    const v = document.createElement('video')
    const end = (s: number | null) => {
      URL.revokeObjectURL(v.src)
      resolve(s)
    }
    v.preload = 'metadata'
    v.onloadedmetadata = () => end(Number.isFinite(v.duration) ? v.duration : null)
    v.onerror = () => end(null)
    v.src = URL.createObjectURL(file)
  })

function must<T extends object>(r: T | { error: string }): T {
  if ('error' in r) throw new Error(r.error as string)
  return r
}

export default function VideoPanel({ film, episodes, cloudflare }: Props) {
  const router = useRouter()
  const [storage, setStorage] = useState<'supabase' | 'cloudflare'>(cloudflare ? 'cloudflare' : 'supabase')
  const [stage, setStage] = useState<{ label: string; percent: number | null } | null>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState<string | null>(null)
  const busy = stage !== null

  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  // Cloudflare хөрвүүлж дуустал жинхэнэ төлвийг асууна
  const processing = episodes.filter((e) => e.upload_status === 'processing').map((e) => e.id).join()
  useEffect(() => {
    if (!processing) return
    const timer = setInterval(async () => {
      for (const id of processing.split(',')) await refreshVideo(film.id, id).catch(() => {})
      router.refresh()
    }, 10_000)
    return () => clearInterval(timer)
  }, [processing, film.id, router])

  async function run(label: string, fn: () => Promise<unknown>) {
    setStage({ label, percent: null })
    setError('')
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message || 'Холболт тасарлаа. Дахин оролдоно уу.')
    }
    setStage(null)
    router.refresh()
  }

  const upload = (file: File) =>
    run('Шалгаж байна', async () => {
      const progress = (percent: number) => setStage({ label: 'Байршуулж байна', percent })
      if (storage === 'cloudflare') {
        if (!file.type.startsWith('video/')) throw new Error('Видео файл сонгоно уу.')
        const { url, episodeId } = must(await startCloudflareUpload(film.id, file.size, file.name))
        await uploadTus(url, file, progress)
        must(await refreshVideo(film.id, episodeId))
      } else {
        const invalid = checkFile('videos', file)
        if (invalid) throw new Error(invalid)
        must(await prepareStorageUpload(film.id, file.size))
        const seconds = await readDuration(file)
        must(await attachStorageVideo(film.id, await uploadFile('videos', file, progress), seconds))
      }
    })

  return (
    <section className="rounded-2xl border border-ridge/60 bg-dusk/40 p-4 sm:p-5">
      <h2 className="font-display text-lg font-bold">Видео ба тоглуулах шалгалт</h2>

      {episodes.length > 0 && (
        <ul className="mt-4 divide-y divide-ridge/60 rounded-xl border border-ridge/60">
          {episodes.map((e) => (
            <li key={e.id} className="p-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="font-semibold">{e.number}-р анги</span>
                <span className={e.upload_status === 'failed' ? 'text-ember' : e.upload_status === 'ready' ? 'text-gold' : 'text-mist'}>{STATUS[e.upload_status]}</span>
                <span className={e.playback_tested_at ? 'text-gold' : 'text-mist'}>{e.playback_tested_at ? 'Тоглож байгааг шалгасан' : 'Тоглуулж шалгаагүй'}</span>
                <span className="ml-auto flex flex-wrap gap-x-4">
                  {e.upload_status !== 'ready' && (
                    <button type="button" disabled={busy} onClick={() => run('Төлөв асууж байна', async () => must(await refreshVideo(film.id, e.id)))} className="min-h-11 text-gold hover:underline">
                      Төлөв шалгах
                    </button>
                  )}
                  {e.upload_status === 'ready' && (
                    <button type="button" onClick={() => setPlaying(playing === e.id ? null : e.id)} className="min-h-11 text-gold hover:underline">
                      {playing === e.id ? 'Хаах' : 'Тоглуулж шалгах'}
                    </button>
                  )}
                  {cloudflare && e.upload_status === 'ready' && /^[a-f0-9]{32}$/.test(e.video_uid) && (
                    <button type="button" disabled={busy} onClick={() => run('Зураг үүсгэж байна', async () => must(await makeThumbnail(film.id, e.id)))} className="min-h-11 text-gold hover:underline">
                      Кадраас арын зураг авах
                    </button>
                  )}
                </span>
              </div>
              {e.upload_error && <p className="mt-1 text-ember">{e.upload_error}</p>}
              {playing === e.id && (
                <div className="mt-3 max-w-2xl overflow-hidden rounded-xl">
                  <Player
                    episodeId={e.id}
                    film={film}
                    onTested={e.playback_tested_at ? undefined : () => run('Хадгалж байна', async () => must(await markPlayback(film.id, e.id)))}
                  />
                  {!e.playback_tested_at && <p className="bg-night p-3 text-xs text-mist">Видео 5 секунд тасралтгүй тоглоход шалгалт автоматаар бүртгэгдэнэ.</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!film.rights_verified ? (
        <p className="mt-4 rounded-xl border border-dashed border-ridge p-4 text-sm text-mist">Түгээх эрхийг баталгаажуулсны дараа видео нэмнэ.</p>
      ) : (
        <div className="mt-5 space-y-5">
          <fieldset disabled={busy}>
            <legend className="mb-1 text-sm">Видео хадгалах газар</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['cloudflare', 'supabase'] as const).map((s) => (
                <label
                  key={s}
                  className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm ${storage === s ? 'border-gold bg-gold/10' : 'border-ridge'} ${s === 'cloudflare' && !cloudflare ? 'opacity-60' : 'cursor-pointer'}`}
                >
                  <input type="radio" name="storage" checked={storage === s} disabled={s === 'cloudflare' && !cloudflare} onChange={() => setStorage(s)} className="accent-[#FFC83D]" />
                  <span>
                    <span className="block font-semibold">{s === 'cloudflare' ? 'Cloudflare Stream' : 'Supabase Storage'}</span>
                    <span className="text-xs text-mist">{s === 'supabase' ? 'Нэг файл 50MB хүртэл' : cloudflare ? 'Том файл, автомат хөрвүүлэлт' : 'Тохируулаагүй байна'}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1 block text-sm">Компьютерээс видео байршуулах</span>
            <input
              type="file"
              accept={storage === 'supabase' ? 'video/mp4,video/webm' : 'video/*'}
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) upload(file)
              }}
              className="block w-full text-sm text-mist"
            />
          </label>

          <details className="rounded-xl border border-ridge/60 p-4">
            <summary className="cursor-pointer text-sm font-semibold">Internet Archive-аас видео авах</summary>
            <div className="mt-4">
              <ArchiveSearch initial={film.original_title ?? film.title}>
                {(item) =>
                  item.verdict.state !== 'open' ? (
                    <p className="text-sm text-ember">Түгээх эрх тодорхойгүй тул импортлохгүй.</p>
                  ) : (
                    <ul className="divide-y divide-ridge/60 text-sm">
                      {item.files.map((f) => {
                        const tooBig = storage === 'supabase' && f.size > SUPABASE_MAX
                        return (
                          <li key={f.name} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span className="min-w-0 break-all">
                              {f.name}
                              <span className="block text-xs text-mist">
                                {[f.format, mb(f.size), f.height && `${f.height}p`, f.seconds && `${Math.round(f.seconds / 60)} мин`].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                            <button
                              type="button"
                              disabled={busy || tooBig}
                              onClick={() => run('Archive-аас зөөж байна', async () => must(await importArchiveVideo(film.id, item.id, f.name, storage)))}
                              className="btn btn-ghost disabled:opacity-40"
                            >
                              {tooBig ? '50MB-аас том' : 'Импортлох'}
                            </button>
                          </li>
                        )
                      })}
                      {item.files.length === 0 && <li className="text-mist">MP4, WebM видео файл алга.</li>}
                    </ul>
                  )
                }
              </ArchiveSearch>
            </div>
          </details>
        </div>
      )}

      {stage && (
        <div className="mt-4">
          <p role="status" className="text-sm">
            {stage.label}… {stage.percent !== null && <span className="font-semibold tabular-nums text-gold">{stage.percent}%</span>}
          </p>
          <div role="progressbar" aria-label={stage.label} aria-valuenow={stage.percent ?? undefined} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-ridge">
            <div className={`h-full rounded-full bg-flame transition-[width] ${stage.percent === null ? 'animate-pulse' : ''}`} style={{ width: `${stage.percent ?? 100}%` }} />
          </div>
          <p className="mt-2 text-xs text-mist">Дуустал энэ хуудсыг хаахгүй байна уу.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{error}</p>}
    </section>
  )
}

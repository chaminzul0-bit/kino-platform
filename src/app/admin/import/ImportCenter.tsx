'use client'
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { TmdbHit, TmdbMovie } from '@/lib/tmdb'
import ArchiveSearch, { mb } from './ArchiveSearch'
import { createDraft, findTmdb, loadTmdb, type Catalog } from './actions'

const IMG = 'https://image.tmdb.org/t/p'
const tab = (on: boolean) =>
  `flex min-h-11 flex-1 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition-colors ${on ? 'border-gold bg-gold/10 text-gold' : 'border-ridge text-mist hover:text-felt'}`

export default function ImportCenter({ tmdb }: { tmdb: boolean }) {
  const router = useRouter()
  const [source, setSource] = useState<'tmdb' | 'archive'>(tmdb ? 'tmdb' : 'archive')
  const [catalog, setCatalog] = useState<Catalog>('prime')
  const [hits, setHits] = useState<TmdbHit[] | null>(null)
  const [movie, setMovie] = useState<TmdbMovie | null>(null)
  const [poster, setPoster] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState<{ error: string; id?: string } | null>(null)

  async function run<R extends object>(label: string, fn: () => Promise<R>, done: (r: Exclude<R, { error: string }>) => void) {
    setBusy(label)
    setError(null)
    const r: R | { error: string; id?: string } = await fn().catch(() => ({ error: 'Холболт тасарлаа. Дахин оролдоно уу.' }))
    setBusy('')
    if ('error' in r) setError(r as { error: string; id?: string })
    else done(r as Exclude<R, { error: string }>)
  }
  const draft = (input: Parameters<typeof createDraft>[0]) =>
    run('Ноорог үүсгэж байна…', () => createDraft(input), (r) => router.push(`/admin/films/${r.id}?ok=draft`))

  return (
    <section className="mt-6 rounded-2xl border border-ridge/60 bg-dusk/60 p-4 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-1 text-sm">Аль санд нэмэх вэ</legend>
          <div className="flex gap-2">
            {(['prime', 'premium'] as const).map((c) => (
              <button key={c} type="button" aria-pressed={catalog === c} onClick={() => setCatalog(c)} className={tab(catalog === c)}>
                {c === 'prime' ? 'PRIME (үнэгүй)' : 'PREMIUM (төлбөртэй)'}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm">Мэдээллийн эх сурвалж</legend>
          <div className="flex gap-2">
            {(['tmdb', 'archive'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={source === s}
                onClick={() => {
                  setSource(s)
                  setError(null)
                }}
                className={tab(source === s)}
              >
                {s === 'tmdb' ? 'TMDB' : 'Internet Archive'}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-5">
        {error && (
          <p role="alert" className="mb-3 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">
            {error.error} {error.id && <Link href={`/admin/films/${error.id}`} className="text-gold underline">Нээх</Link>}
          </p>
        )}

        {source === 'archive' ? (
          <ArchiveSearch>
            {(item) => (
              <div className="space-y-3">
                <p className="text-sm text-mist">
                  {item.files.length ? `${item.files.length} видео файл, хамгийн бага нь ${mb(item.files[0].size)}.` : 'MP4, WebM видео файл алга.'}
                </p>
                <button
                  type="button"
                  disabled={!!busy || item.verdict.state !== 'open'}
                  onClick={() => draft({ source: 'archive', id: item.id, catalog })}
                  className="btn btn-primary disabled:opacity-50"
                >
                  {busy || 'Ноорог үүсгэх'}
                </button>
                {item.verdict.state !== 'open' && <p className="text-sm text-ember">Түгээх эрх тодорхойгүй тул импортлохгүй.</p>}
              </div>
            )}
          </ArchiveSearch>
        ) : !tmdb ? (
          <p className="rounded-xl border border-dashed border-ridge p-4 text-sm text-mist">
            TMDB холбогдоогүй байна. Vercel → Settings → Environment Variables-д <code>TMDB_API_TOKEN</code> нэмээд дахин deploy хийнэ үү.
          </p>
        ) : (
          <>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                const q = new FormData(e.currentTarget).get('q') as string
                setMovie(null)
                run('Хайж байна…', () => findTmdb(q), (r) => setHits(r.hits))
              }}
              className="grid grid-cols-[1fr_auto] gap-2"
            >
              <input name="q" type="search" required aria-label="TMDB-ээс хайх" placeholder="Киноны нэр" className="field" />
              <button disabled={!!busy} className="btn btn-primary disabled:opacity-60">Хайх</button>
            </form>
            <p role="status" className="mt-2 min-h-5 text-sm text-mist">{busy || (hits && !movie ? `${hits.length} кино олдлоо` : '')}</p>

            {movie ? (
              <div className="mt-2 rounded-2xl border border-ridge/60 bg-night/40 p-4">
                <button type="button" onClick={() => setMovie(null)} className="min-h-11 text-sm text-gold hover:underline">← Хайлтын үр дүн</button>
                <h3 className="mt-1 font-display text-lg font-bold">
                  {movie.title} {movie.original_title !== movie.title && <span className="text-mist">({movie.original_title})</span>}
                </h3>
                <p className="text-sm text-mist">
                  {[movie.year, movie.genre, movie.runtime && `${movie.runtime} мин`, movie.country, movie.rating && `★ ${movie.rating}`].filter(Boolean).join(' · ')}
                </p>
                {movie.description && <p className="mt-3 max-w-prose text-sm">{movie.description}</p>}
                <p className="mt-3 text-sm text-mist">Найруулагч: {movie.director ?? '—'}. Жүжигчид: {movie.cast ?? '—'}</p>
                <fieldset className="mt-4">
                  <legend className="mb-2 text-sm">Постер сонгох</legend>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
                    {movie.posters.map((p, i) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={poster === p}
                        aria-label={`${i + 1}-р постер`}
                        onClick={() => setPoster(p)}
                        className={`overflow-hidden rounded-md ring-2 ${poster === p ? 'ring-gold' : 'ring-transparent hover:ring-felt/40'}`}
                      >
                        <img src={`${IMG}/w185${p}`} alt="" className="aspect-[2/3] w-full object-cover" />
                      </button>
                    ))}
                    {movie.posters.length === 0 && <p className="col-span-full text-sm text-mist">Постер алга. Дараа нь өөрөө байршуулж болно.</p>}
                  </div>
                </fieldset>
                <button type="button" disabled={!!busy} onClick={() => draft({ source: 'tmdb', id: movie.id, poster, catalog })} className="btn btn-primary mt-5 disabled:opacity-60">
                  {busy || 'Ноорог үүсгэх'}
                </button>
                <p className="mt-2 text-xs text-mist">TMDB зөвхөн мэдээлэл өгнө, видео түгээх эрх өгөхгүй. Эрхийн баримтыг дараагийн алхамд оруулна.</p>
              </div>
            ) : (
              hits && (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {hits.map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() =>
                          run('Мэдээлэл авч байна…', () => loadTmdb(h.id), (r) => {
                            setMovie(r.movie)
                            setPoster(r.movie.posters[0] ?? null)
                          })
                        }
                        className="flex h-full w-full gap-3 rounded-xl border border-ridge/60 p-3 text-left text-sm hover:border-felt/40"
                      >
                        {h.poster ? <img src={`${IMG}/w92${h.poster}`} alt="" className="h-24 w-16 shrink-0 rounded object-cover" /> : <span className="h-24 w-16 shrink-0 rounded bg-ridge" />}
                        <span className="min-w-0">
                          <span className="block font-semibold">{h.title}</span>
                          <span className="text-xs text-mist">{[h.year, h.rating ? `★ ${h.rating.toFixed(1)}` : ''].filter(Boolean).join(' · ')}</span>
                          <span className="mt-1 line-clamp-2 text-xs text-felt/75">{h.overview}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            )}
          </>
        )}
      </div>
    </section>
  )
}

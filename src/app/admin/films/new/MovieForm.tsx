'use client'
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { checkFile, uploadFile } from '@/lib/upload'
import { createMovie } from '../../actions'
import type { Category } from '../../fields'

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
}
const slugify = (s: string) =>
  [...s.toLowerCase()].map((c) => LATIN[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const mb = (f: File) => `${(f.size / 1024 / 1024).toFixed(1)}MB`

type Stage = { label: string; percent: number } | null

export default function MovieForm({ categories }: { categories: Category[] }) {
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState<string | null>(null) // null = нэрнээс автоматаар
  const [poster, setPoster] = useState<{ file: File; preview: string } | null>(null)
  const [video, setVideo] = useState<File | null>(null)
  const [minutes, setMinutes] = useState('')
  const [free, setFree] = useState(true)
  const [publish, setPublish] = useState(false)
  const [stage, setStage] = useState<Stage>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ id: string; slug: string; published: boolean; warning?: string } | null>(null)
  // Хадгалах үед алдаа гарвал аль хэдийн байршсан файлыг дахин илгээхгүй
  const uploaded = useRef(new Map<File, string>())
  const busy = stage !== null

  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  const pickPoster = (file?: File) => {
    if (!file) return
    const invalid = checkFile('posters', file)
    if (invalid) return setError(invalid)
    setError('')
    setPoster({ file, preview: URL.createObjectURL(file) })
  }

  const pickVideo = (file?: File) => {
    if (!file) return
    if (file.type !== 'video/mp4') return setError('Зөвхөн MP4 видео оруулна.')
    setError('')
    setVideo(file)
    // Үргэлжлэх хугацааг файлаас нь уншина
    const probe = document.createElement('video')
    probe.preload = 'metadata'
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration)) setMinutes(String(Math.round((probe.duration / 60) * 100) / 100))
      URL.revokeObjectURL(probe.src)
    }
    probe.src = URL.createObjectURL(file)
  }

  const send = async (bucket: 'posters' | 'videos', file: File, label: string) => {
    const ready = uploaded.current.get(file)
    if (ready) return ready
    setStage({ label, percent: 0 })
    const ref = await uploadFile(bucket, file, (percent) => setStage({ label, percent }))
    uploaded.current.set(file, ref)
    return ref
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const get = (k: string) => (form.get(k) as string | null)?.trim() || null
    const finalSlug = slug ?? slugify(title)
    setError('')
    if (!video) return setError('MP4 видео файлаа сонгоно уу.')
    if (!finalSlug) return setError('URL нэрийг латин үсгээр бичнэ үү.')
    try {
      // Том файл илгээхээс өмнө давхардлыг шалгана
      setStage({ label: 'Шалгаж байна', percent: 0 })
      const { data: taken } = await createClient().from('films').select('id').eq('slug', finalSlug).maybeSingle()
      if (taken) throw new Error('Ийм URL нэртэй кино аль хэдийн байна. Өөр нэр өгнө үү.')

      const posterUrl = poster ? await send('posters', poster.file, 'Постер байршуулж байна') : null
      const videoRef = await send('videos', video, 'Видео байршуулж байна')
      setStage({ label: 'Мэдээлэл хадгалж байна', percent: 100 })
      const result = await createMovie({
        slug: finalSlug,
        title: title.trim(),
        description: get('description'),
        poster_url: posterUrl,
        trailer_url: get('trailer_url'),
        genre: get('genre'),
        category_id: get('category_id'),
        release_year: Number(get('release_year')) || null,
        price: Number(get('price')) || null,
        license_type: get('license_type'),
        license_url: get('license_url'),
        attribution: get('attribution'),
        video: videoRef,
        minutes: Number(minutes) || null,
        is_free: free,
        publish,
      })
      if ('error' in result) throw new Error(result.error)
      setDone({ id: result.id, slug: finalSlug, published: publish && !result.warning, warning: result.warning })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setStage(null)
    }
  }

  if (done)
    return (
      <div role="status" className="max-w-xl rounded-2xl border border-gold/50 bg-gold/10 p-6">
        <h2 className="font-display text-xl font-bold">«{title}» нэмэгдлээ</h2>
        <p className="mt-2 text-sm text-mist">
          {done.warning ?? (done.published ? 'Кино сайт дээр харагдаж байна.' : 'Кино нуусан төлөвтэй хадгалагдлаа. Бэлэн болмогц нийтэлнэ үү.')}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {done.published && <Link href={`/film/${done.slug}`} className="btn btn-primary">Сайт дээр харах</Link>}
          <Link href={`/admin/films/${done.id}`} className="btn btn-ghost">Засах</Link>
          <Link href="/admin/films" className="btn btn-ghost">Бүх кино</Link>
        </div>
      </div>
    )

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset disabled={busy} className="grid gap-8 xl:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <Field label="Киноны нэр" required>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} className="field" />
          </Field>
          <Field label="URL нэр" hint="Киноны хуудасны хаяг. Нэрнээс автоматаар үүснэ.">
            <input
              value={slug ?? slugify(title)}
              onChange={(e) => setSlug(e.target.value)}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Жижиг латин үсэг, тоо, зураас"
              required
              className="field"
            />
          </Field>
          <Field label="Тайлбар">
            <textarea name="description" rows={4} className="field" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ангилал">
              <select name="category_id" className="field">
                <option value="">Ангилалгүй</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Төрөл">
              <input name="genre" placeholder="Уран зөгнөл" className="field" />
            </Field>
            <Field label="Гарсан он">
              <input name="release_year" type="number" min={1888} max={2100} className="field" />
            </Field>
            <Field label="Үргэлжлэх хугацаа (минут)" hint="Видео сонгоход автоматаар бөглөгдөнө.">
              <input value={minutes} onChange={(e) => setMinutes(e.target.value)} type="number" min={0} step="any" className="field" />
            </Field>
          </div>
          <Field label="Trailer URL">
            <input name="trailer_url" type="url" pattern="https://.*" title="https:// гэж эхэлсэн линк" placeholder="https://www.youtube.com/watch?v=…" className="field" />
          </Field>

          <Choice legend="Үзэх эрх" name="access" value={free} onChange={setFree} yes="Free" no="Premium" />
          {!free && (
            <Field label="Ганцаар нь худалдах үнэ (₮)" hint="Хоосон бол 4,999₮. Premium багцтай хэрэглэгч үнэгүй үзнэ.">
              <input name="price" type="number" min={1} step={1} className="field" />
            </Field>
          )}
          <Choice legend="Төлөв" name="status" value={publish} onChange={setPublish} yes="Нийтлэх" no="Нуух" />

          <section className="space-y-4 rounded-2xl border border-ridge/60 p-4">
            <div>
              <h2 className="font-semibold">Зохиогчийн эрх</h2>
              <p className="text-sm text-mist">Нийтлэхийн тулд гурвууланг нь бөглөнө. Нуусан киног дараа нь бөглөж болно.</p>
            </div>
            <Field label="Лиценз" required={publish}>
              <input name="license_type" required={publish} placeholder="CC BY 3.0 эсвэл Өөрийн бүтээл" className="field" />
            </Field>
            <Field label="Лиценз, эрхийн баримтын линк" required={publish}>
              <input name="license_url" type="url" required={publish} placeholder="https://creativecommons.org/licenses/by/3.0/" className="field" />
            </Field>
            <Field label="Кредит текст" required={publish}>
              <input name="attribution" required={publish} placeholder="© Blender Foundation" className="field" />
            </Field>
          </section>
        </div>

        <div className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <FileDrop label="Постер зураг" hint="JPG, PNG, WebP. 2:3 харьцаа, 5MB хүртэл" accept="image/jpeg,image/png,image/webp,image/avif" onPick={pickPoster}>
            {poster && <img src={poster.preview} alt="Сонгосон постер" className="aspect-[2/3] w-full rounded-lg object-cover" />}
          </FileDrop>
          <FileDrop label="MP4 видео файл *" hint="Supabase Free багцад 50MB хүртэл" accept="video/mp4" onPick={pickVideo}>
            {video && <p className="break-all text-sm"><span className="font-semibold">{video.name}</span> <span className="text-mist">{mb(video)}</span></p>}
          </FileDrop>
        </div>
      </fieldset>

      {error && <p role="alert" className="rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{error}</p>}
      {stage && (
        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span role="status">{stage.label}…</span>
            <span className="font-semibold tabular-nums text-gold">{stage.percent}%</span>
          </div>
          <div role="progressbar" aria-label={stage.label} aria-valuenow={stage.percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-ridge">
            <div className="h-full rounded-full bg-flame transition-[width]" style={{ width: `${stage.percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-mist">Дуустал энэ хуудсыг хаахгүй байна уу.</p>
        </div>
      )}
      <button disabled={busy} className="btn btn-primary w-full disabled:opacity-60 sm:w-auto sm:px-10">
        {busy ? 'Байршуулж байна…' : 'Upload Movie'}
      </button>
    </form>
  )
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm">
        {label}
        {required && <span className="text-gold"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mist">{hint}</span>}
    </label>
  )
}

function Choice({ legend, name, value, onChange, yes, no }: { legend: string; name: string; value: boolean; onChange: (v: boolean) => void; yes: string; no: string }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map((v) => (
          <label
            key={String(v)}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-gold ${
              value === v ? 'border-gold bg-gold/10 text-gold' : 'border-ridge text-mist hover:text-felt'
            }`}
          >
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {v ? yes : no}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function FileDrop({ label, hint, accept, onPick, children }: { label: string; hint: string; accept: string; onPick: (f?: File) => void; children?: React.ReactNode }) {
  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        onPick(e.dataTransfer.files[0])
      }}
      className="block cursor-pointer rounded-2xl border border-dashed border-ridge bg-dusk/60 p-4 transition-colors hover:border-felt/50 has-focus-visible:border-gold"
    >
      <span className="block text-sm font-semibold">{label}</span>
      <span className="mb-3 block text-xs text-mist">{hint}</span>
      {children}
      <span className="mt-3 block text-sm font-semibold text-gold">{children ? 'Өөр файл сонгох' : 'Файл сонгох эсвэл энд чирж оруулах'}</span>
      <input type="file" accept={accept} onChange={(e) => onPick(e.target.files?.[0])} className="sr-only" />
    </label>
  )
}

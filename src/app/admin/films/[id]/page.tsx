import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Episode, Film } from '@/lib/types'
import { requireAdmin } from '../../guard'
import { FilmFields, dbError, filmFromForm } from '../../fields'
import ConfirmButton from '@/components/ConfirmButton'
import { isCloudflareConfigured } from '@/lib/cloudflare'
import UploadField from '../../UploadField'
import RightsForm from './RightsForm'
import VideoPanel from './VideoPanel'
import { deleteEpisode, deleteFilm, setAccess, setPublished } from '../../actions'

export const maxDuration = 300 // Archive → Storage зөөлт энэ хуудасны action-аар явна

async function updateFilm(formData: FormData) {
  'use server'
  const { supabase } = await requireAdmin()
  const id = formData.get('film_id') as string
  const { error } = await supabase.from('films').update(filmFromForm(formData)).eq('id', id)
  if (error) redirect(`/admin/films/${id}?error=${encodeURIComponent(dbError(error))}`)
  revalidatePath(`/admin/films/${id}`)
  redirect(`/admin/films/${id}?ok=saved`)
}

function episodeFromForm(formData: FormData) {
  const get = (k: string) => (formData.get(k) as string | null)?.trim() || null
  const mins = Number(formData.get('duration_minutes'))
  return {
    number: Number(formData.get('number')),
    title: get('title'),
    video_uid: get('video_uid'), // Cloudflare-аас хуулсан ID
    subtitle_url: get('subtitle_url'),
    duration_seconds: mins ? Math.round(mins * 60) : null,
    is_free: formData.get('is_free') === 'on',
  }
}

async function saveEpisode(formData: FormData) {
  'use server'
  const { supabase } = await requireAdmin()
  const id = formData.get('film_id') as string
  const episodeId = formData.get('episode_id') as string | null
  const values = episodeFromForm(formData)
  // Premium ангийг нийтийн линкээр оруулбал хэн ч тараах боломжтой болно
  if (!values.is_free && /^https?:/i.test(values.video_uid ?? ''))
    redirect(
      `/admin/films/${id}?error=${encodeURIComponent('Premium ангийн видеог файлаар байршуулна уу (эсвэл Cloudflare ID). Нийтийн линк зөвхөн үнэгүй ангид болно.')}`
    )
  const { error } = episodeId
    ? await supabase.from('episodes').update(values).eq('id', episodeId)
    : await supabase.from('episodes').insert({ film_id: id, ...values })
  if (error) redirect(`/admin/films/${id}?error=${encodeURIComponent(dbError(error))}`)
  revalidatePath(`/admin/films/${id}`)
  redirect(`/admin/films/${id}?ok=${episodeId ? 'saved' : 'episode'}`)
}

const OK: Record<string, string> = { saved: 'Өөрчлөлт хадгалагдлаа.', episode: 'Анги нэмэгдлээ.', draft: 'Ноорог үүслээ. Эрхийг баталгаажуулж, видео нэмж, тоглуулж шалгаад «Нийтлэх» дарна.', rights: 'Эрхийн мэдээлэл хадгалагдлаа.' }

export default async function EditFilmPage({ params, searchParams }: PageProps<'/admin/films/[id]'>) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  const sp = await searchParams
  const { data } = await supabase.from('films').select('*, episodes(id, film_id, number, title, duration_seconds, subtitle_url, is_free, upload_status, upload_error, playback_tested_at)').eq('id', id).single()
  if (!data) notFound()
  const { data: categories } = await supabase.from('categories').select('id, name').order('sort')
  const { data: videos } = await supabase.rpc('admin_episode_videos', { p_film_id: id })
  const uid = new Map(((videos ?? []) as { id: string; video_uid: string }[]).map((v) => [v.id, v.video_uid]))
  const film = data as unknown as Film & { episodes: Episode[] }
  const episodes = film.episodes
    .map((e) => ({ ...e, video_uid: uid.get(e.id) ?? '' }))
    .sort((a, b) => a.number - b.number)
  const premium = episodes.some((e) => !e.is_free)
  const nextNumber = (episodes.at(-1)?.number ?? 0) + 1

  return (
    <main className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">{film.title}</h1>
          <p className="text-sm text-mist">
            {film.in_premium ? 'PREMIUM сан · ' : film.in_prime ? 'PRIME сан · ' : ''}
            {film.is_published ? 'Нийтлэгдсэн' : 'Ноорог'} · {episodes.length === 0 ? 'Видеогүй' : premium ? 'Premium' : 'Free'} ·{' '}
            <Link href={`/film/${film.slug}`} className="text-gold hover:underline">
              Сайт дээр харах
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
        {episodes.length > 0 && (
          <form action={setAccess}>
            <input type="hidden" name="film_id" value={film.id} />
            <input type="hidden" name="free" value={premium ? '1' : '0'} />
            <button className="btn btn-ghost">{premium ? 'Free болгох' : 'Premium болгох'}</button>
          </form>
        )}
        <form action={setPublished}>
          <input type="hidden" name="film_id" value={film.id} />
          <input type="hidden" name="publish" value={film.is_published ? '0' : '1'} />
          <button className={`btn ${film.is_published ? 'btn-ghost' : 'btn-primary'}`}>
            {film.is_published ? 'Нуух' : 'Нийтлэх'}
          </button>
        </form>
        </div>
      </div>

      {typeof sp.error === 'string' && (
        <p role="alert" className="rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{sp.error}</p>
      )}
      {typeof sp.ok === 'string' && OK[sp.ok] && (
        <p role="status" className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-sm">{OK[sp.ok]}</p>
      )}

      <RightsForm key={`${film.rights_verified_at}-${film.in_premium}-${film.in_prime}`} film={film} />
      <VideoPanel film={film} episodes={episodes} cloudflare={isCloudflareConfigured()} />

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Ангиуд</h2>
        <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60">
          {episodes.map((ep) => (
            <li key={ep.id} className="px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
              <span className="w-6 font-bold text-mist">{ep.number}</span>
              <span className="min-w-0 flex-1">
                {ep.title || '—'}
                <span className="block truncate text-xs text-mist">{ep.video_uid}</span>
              </span>
              <span className={ep.is_free ? 'text-gold' : 'text-flame'}>{ep.is_free ? 'Free' : 'Premium'}</span>
              <form action={deleteEpisode}>
                <input type="hidden" name="film_id" value={film.id} />
                <input type="hidden" name="episode_id" value={ep.id} />
                <ConfirmButton
                  message={`${ep.number}-р анги, түүний видеог бүрмөсөн устгах уу? Буцаах боломжгүй.`}
                  className="min-h-11 px-2 text-mist hover:text-ember"
                  aria-label={`${ep.number}-р ангийг устгах`}
                >
                  Устгах
                </ConfirmButton>
              </form>
              </div>
              <details className="mt-1">
                <summary className="cursor-pointer text-gold">Засах</summary>
                <form action={saveEpisode} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="film_id" value={film.id} />
                  <input type="hidden" name="episode_id" value={ep.id} />
                  <EpisodeFields ep={ep} number={ep.number} />
                  <div className="sm:text-right">
                    <button className="btn btn-primary">Анги хадгалах</button>
                  </div>
                </form>
              </details>
            </li>
          ))}
          {episodes.length === 0 && <li className="px-4 py-3 text-sm text-mist">Анги нэмэгдээгүй байна.</li>}
        </ul>

        <form action={saveEpisode} className="mt-4 grid gap-3 rounded-2xl border border-ridge/60 p-4 sm:grid-cols-2">
          <input type="hidden" name="film_id" value={film.id} />
          <EpisodeFields number={nextNumber} />
          <div className="sm:text-right">
            <button className="btn btn-primary">Анги нэмэх</button>
          </div>
        </form>
      </section>

      <form action={updateFilm} className="max-w-xl space-y-4">
        <h2 className="font-display text-lg font-bold">Киноны мэдээлэл</h2>
        <input type="hidden" name="film_id" value={film.id} />
        <FilmFields film={film} categories={categories ?? []} />
        <button className="btn btn-primary">Өөрчлөлт хадгалах</button>
      </form>

      <section id="delete" className="max-w-xl scroll-mt-24 rounded-2xl border border-ember/40 p-4 text-sm">
        <h2 className="font-semibold text-ember">Киног устгах</h2>
        <form action={deleteFilm} className="mt-3 space-y-3">
          <input type="hidden" name="film_id" value={film.id} />
          <label className="block">
            <span className="mb-1 block">
              Бүх анги, видео файл хамт устана, буцаах боломжгүй. Баталгаажуулж «{film.title}» гэж бичнэ үү.
            </span>
            <input name="confirm" required autoComplete="off" className="field" />
          </label>
          <button className="btn btn-ghost">Бүрмөсөн устгах</button>
        </form>
      </section>
    </main>
  )
}

function EpisodeFields({ ep, number }: { ep?: Episode; number: number }) {
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-sm">Дугаар</span>
        <input name="number" type="number" min={1} defaultValue={number} required className="field" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm">Ангийн нэр</span>
        <input name="title" defaultValue={ep?.title ?? ''} className="field" />
      </label>
      <div className="sm:col-span-2">
        <UploadField
          name="video_uid"
          label="Видео: файл сонгох, эсвэл Cloudflare Video ID / үнэгүй ангид .m3u8, .mp4 линк"
          bucket="videos"
          required
          defaultValue={ep?.video_uid}
        />
      </div>
      <UploadField name="subtitle_url" label="Хадмалын (.vtt) линк" bucket="subtitles" defaultValue={ep?.subtitle_url ?? ''} />
      <label className="block">
        <span className="mb-1 block text-sm">Үргэлжлэх хугацаа (минут)</span>
        <input
          name="duration_minutes"
          type="number"
          step="any"
          min={0}
          defaultValue={ep?.duration_seconds ? ep.duration_seconds / 60 : ''}
          className="field"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_free" defaultChecked={ep?.is_free} className="h-5 w-5 accent-[#FFC83D]" /> Үнэгүй анги
      </label>
    </>
  )
}

'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { archiveUrl, getArchiveItem, searchArchive } from '@/lib/archive'
import * as cf from '@/lib/cloudflare'
import { TMDB_IMAGE, getTmdbMovie, searchTmdb } from '@/lib/tmdb'
import { dbError } from '../fields'
import { requireAdmin } from '../guard'

// Бүх action requireAdmin-аар шалгана; RLS болон trigger давхар хамгаална. Алдааг { error } болгож админд харуулна.
type Db = Awaited<ReturnType<typeof requireAdmin>>['supabase']
export type Catalog = 'prime' | 'premium'

const MAX_FILE = 50 * 1024 * 1024 // Supabase Free
const MAX_STORAGE = 950_000_000

async function attempt<T extends object>(fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn()
  } catch (e) {
    return { error: (e as Error).message }
  }
}
const check = ({ error }: { error: { code?: string; message: string } | null }) => {
  if (error) throw new Error(dbError(error))
}

export async function findTmdb(query: string) {
  await requireAdmin()
  return attempt(async () => ({ hits: await searchTmdb(query.trim().slice(0, 100)) }))
}
export async function loadTmdb(id: number) {
  await requireAdmin()
  return attempt(async () => ({ movie: await getTmdbMovie(Math.trunc(Number(id))) }))
}
export async function findArchive(query: string) {
  await requireAdmin()
  return attempt(async () => ({ hits: await searchArchive(query.slice(0, 100)) }))
}
export async function loadArchive(id: string) {
  await requireAdmin()
  return attempt(async () => ({ item: await getArchiveItem(id) }))
}

const slugify = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '')

/** Зөвшөөрөгдсөн хаягаас зургийг өөрийн posters bucket руу хуулна. */
async function saveImage(supabase: Db, path: string, size: string) {
  if (!/^\/[\w-]+\.(jpg|png)$/.test(path)) throw new Error('Зургийн хаяг буруу байна.')
  const res = await fetch(`${TMDB_IMAGE}/${size}${path}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null)
  if (!res?.ok) throw new Error('TMDB-ээс зураг татаж чадсангүй.')
  return storeImage(supabase, await res.arrayBuffer(), res.headers.get('content-type') ?? 'image/jpeg')
}
async function storeImage(supabase: Db, body: ArrayBuffer, contentType: string) {
  const bucket = supabase.storage.from('posters')
  const name = `${crypto.randomUUID()}.${contentType === 'image/png' ? 'png' : 'jpg'}`
  check(await bucket.upload(name, body, { contentType, cacheControl: '31536000' }))
  return bucket.getPublicUrl(name).data.publicUrl
}

/** Мэдээллийг эх сурвалжаас серверт дахин авч, нийтлэгдээгүй ноорог үүсгэнэ. Видео, эрхийг дараагийн алхамд нэмнэ. */
export async function createDraft(input: { source: 'tmdb'; id: number; poster: string | null; catalog: Catalog } | { source: 'archive'; id: string; catalog: Catalog }) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const catalog = { in_prime: input.catalog === 'prime', in_premium: input.catalog === 'premium' }
    const { data: existing } = await supabase
      .from('films').select('id, title').eq('external_source', input.source).eq('external_movie_id', String(input.id)).maybeSingle()
    if (existing) return { error: `«${existing.title}» аль хэдийн импортлогдсон байна.`, id: existing.id as string }

    let film: Record<string, unknown>
    let name: string
    if (input.source === 'tmdb') {
      const m = await getTmdbMovie(Math.trunc(Number(input.id)))
      const poster = input.poster && m.posters.includes(input.poster) ? input.poster : m.posters[0]
      const [poster_url, backdrop_url] = await Promise.all([
        poster ? saveImage(supabase, poster, 'w780') : null,
        m.backdrop ? saveImage(supabase, m.backdrop, 'w1280') : null,
      ])
      name = `${m.original_title} ${m.year ?? ''}`
      if (!slugify(m.original_title)) name = `${m.title} ${m.year ?? ''}`
      film = {
        title: m.title, original_title: m.original_title, description: m.description, description_en: m.description_en, release_year: m.year,
        genre: m.genre, rating: m.rating, country: m.country, director: m.director, cast_names: m.cast, trailer_url: m.trailer, poster_url, backdrop_url,
      }
    } else {
      const a = await getArchiveItem(input.id)
      name = `${a.title} ${a.year}`
      const open = a.verdict.state === 'open'
      film = {
        title: a.title, original_title: a.title, release_year: Number(a.year) || null, source_url: a.source,
        license_type: open ? a.verdict.label : null, license_url: open ? a.licenseUrl : null, attribution: a.creator || null,
      }
    }
    const slug = slugify(name) || `${input.source}-${slugify(String(input.id))}`
    const { data: taken } = await supabase.from('films').select('id').eq('slug', slug).maybeSingle()
    const { data, error } = await supabase
      .from('films')
      .insert({ ...film, ...catalog, slug: taken ? `${slug}-${slugify(String(input.id))}` : slug, external_source: input.source, external_movie_id: String(input.id), is_published: false })
      .select('id')
      .single()
    if (error) throw new Error(dbError(error))
    revalidatePath('/admin', 'layout')
    return { id: data.id as string }
  })
}

/** Түгээх эрхийн мэдээлэл. «Баталгаажуулах» нь админы хариуцлагатай мэдэгдэл, түүхэнд бичигдэнэ. */
export async function saveRights(formData: FormData) {
  const { supabase } = await requireAdmin()
  const get = (k: string) => (formData.get(k) as string | null)?.trim() || null
  const id = get('film_id')
  const verified = formData.get('rights_verified') === 'on'
  const catalog = get('catalog')
  const { error } = await supabase
    .from('films')
    .update({
      license_type: get('license_type'),
      license_url: get('license_url'),
      attribution: get('attribution'),
      rights_holder: get('rights_holder'),
      license_start_date: get('license_start_date'),
      license_expiry_date: get('license_expiry_date'),
      territory: get('territory')?.toUpperCase().replace(/\s/g, '') ?? null,
      streaming_permission: formData.get('streaming_permission') === 'on',
      rights_verified: verified,
      rights_verified_at: verified ? new Date().toISOString() : null,
      in_prime: catalog === 'prime',
      in_premium: catalog === 'premium',
    })
    .eq('id', id)
  revalidatePath('/', 'layout')
  redirect(`/admin/films/${id}?${error ? `error=${encodeURIComponent(dbError(error))}` : 'ok=rights'}`)
}

/** Видео нэмэхийн өмнө: эрх баталгаажсан байх ёстой. */
async function cleared(supabase: Db, filmId: string) {
  const { data: film } = await supabase.from('films').select('id, title, in_premium, rights_verified, source_url, episodes(number)').eq('id', filmId).maybeSingle()
  if (!film) throw new Error('Кино олдсонгүй.')
  if (!film.rights_verified) throw new Error('Түгээх эрх баталгаажаагүй тул видео нэмэх боломжгүй.')
  return { ...film, next: Math.max(0, ...film.episodes.map((e) => e.number)) + 1 }
}
async function addEpisode(supabase: Db, film: Awaited<ReturnType<typeof cleared>>, values: Record<string, unknown>) {
  const { data, error } = await supabase
    .from('episodes')
    .insert({ film_id: film.id, number: film.next, title: film.next === 1 ? film.title : null, is_free: !film.in_premium, ...values })
    .select('id')
    .single()
  if (error) throw new Error(dbError(error))
  revalidatePath(`/admin/films/${film.id}`)
  return { episodeId: data.id as string }
}

async function assertRoom(supabase: Db, size: number) {
  if (size > MAX_FILE) throw new Error('Файл 50MB-аас том тул Supabase Free багцад багтахгүй. Cloudflare Stream сонгоно уу.')
  const { data, error } = await supabase.rpc('admin_storage_used')
  if (error) throw new Error(dbError(error))
  if (Number(data) + size > MAX_STORAGE)
    throw new Error(`Supabase Storage дүүрэх гэж байна: ${Math.round(Number(data) / 1e6)}MB ашигласан, ${Math.round(size / 1e6)}MB нэмэх гэж байна. Cloudflare эсвэл Pro багц хэрэгтэй.`)
}
export async function prepareStorageUpload(filmId: string, size: number) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    await cleared(supabase, filmId)
    await assertRoom(supabase, size)
    return { ok: true }
  })
}

/** Браузераас Storage-д орсон файлыг үнэхээр байгаа эсэхийг шалгаж байж анги болгоно. */
export async function attachStorageVideo(filmId: string, ref: string, seconds: number | null) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const path = ref.match(/^storage:([\w-]+\.(?:mp4|webm))$/)?.[1]
    if (!path) throw new Error('Видео файл буруу байна.')
    const film = await cleared(supabase, filmId)
    const { data } = await supabase.storage.from('videos').info(path)
    if (!data?.size) throw new Error('Видео Storage-д олдсонгүй. Дахин байршуулна уу.')
    return addEpisode(supabase, film, {
      video_uid: ref, file_size: data.size, mime_type: data.contentType, duration_seconds: seconds ? Math.round(seconds) : null,
    })
  })
}

export async function startCloudflareUpload(filmId: string, size: number, name: string) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    if (!(size > 0)) throw new Error('Файл хоосон байна.')
    const film = await cleared(supabase, filmId)
    const { url, uid } = await cf.createUpload(Math.trunc(size), name.slice(0, 200))
    return { url, ...(await addEpisode(supabase, film, { video_uid: uid, upload_status: 'uploading' })) }
  })
}

/** Лиценз нь тодорхой нээлттэй бүтээлийг л зөөнө. Файлын нэрийг Archive-ийн жагсаалттай тулгана. */
export async function importArchiveVideo(filmId: string, archiveId: string, fileName: string, target: 'supabase' | 'cloudflare') {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const film = await cleared(supabase, filmId)
    const item = await getArchiveItem(archiveId)
    if (item.verdict.state !== 'open') throw new Error(`Импортлохгүй: ${item.verdict.label}. ${item.verdict.reason}`)
    const file = item.files.find((f) => f.name === fileName)
    if (!file) throw new Error('Archive дээр ийм видео файл алга.')
    const url = archiveUrl(item.id, file.name)

    let result: { episodeId: string }
    if (target === 'cloudflare') {
      const uid = await cf.copyFromUrl(url, film.title)
      result = await addEpisode(supabase, film, { video_uid: uid, upload_status: 'processing', duration_seconds: file.seconds })
    } else {
      await assertRoom(supabase, file.size)
      const res = await fetch(url, { signal: AbortSignal.timeout(240_000) }).catch(() => null)
      if (!res?.ok) throw new Error('Archive-аас татаж чадсангүй. Дахин оролдоно уу.')
      const body = await res.arrayBuffer().catch(() => null)
      if (body?.byteLength !== file.size) throw new Error('Татсан файлын хэмжээ таарахгүй байна. Дахин оролдоно уу.')
      const webm = /\.webm$/i.test(file.name)
      const path = `${crypto.randomUUID()}.${webm ? 'webm' : 'mp4'}`
      const mime = webm ? 'video/webm' : 'video/mp4'
      check(await supabase.storage.from('videos').upload(path, body, { contentType: mime }))
      try {
        result = await addEpisode(supabase, film, { video_uid: `storage:${path}`, file_size: file.size, mime_type: mime, duration_seconds: file.seconds })
      } catch (e) {
        await supabase.storage.from('videos').remove([path])
        throw e
      }
    }
    if (!film.source_url) await supabase.from('films').update({ source_url: item.source }).eq('id', film.id)
    return result
  })
}

async function findEpisode(supabase: Db, filmId: string, episodeId: string) {
  const { data, error } = await supabase.rpc('admin_episode_videos', { p_film_id: filmId })
  if (error) throw new Error(dbError(error))
  const uid = (data as { id: string; video_uid: string }[]).find((v) => v.id === episodeId)?.video_uid
  if (!uid) throw new Error('Анги олдсонгүй.')
  return uid
}

/** Cloudflare-ийн жинхэнэ төлвийг асууж хадгална. */
export async function refreshVideo(filmId: string, episodeId: string) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const uid = await findEpisode(supabase, filmId, episodeId)
    if (!cf.isCloudflareUid(uid)) return { status: 'ready' as const, percent: null }
    const v = await cf.getVideo(uid)
    const known = Object.fromEntries(Object.entries({ duration_seconds: v.seconds, file_size: v.size, resolution: v.resolution }).filter(([, x]) => x))
    check(await supabase.from('episodes').update({ upload_status: v.status, upload_error: v.error, ...known }).eq('id', episodeId))
    revalidatePath(`/admin/films/${filmId}`)
    return { status: v.status, percent: v.percent }
  })
}

/** Браузер дээр видео үнэхээр урагшилж тоглосны дараа л дуудагдана. */
export async function markPlayback(filmId: string, episodeId: string) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const uid = await findEpisode(supabase, filmId, episodeId)
    if (cf.isCloudflareUid(uid) && (await cf.getVideo(uid)).status !== 'ready') throw new Error('Cloudflare видеог хараахан бэлэн болгоогүй байна.')
    check(await supabase.from('episodes').update({ playback_tested_at: new Date().toISOString() }).eq('id', episodeId).eq('upload_status', 'ready'))
    revalidatePath(`/admin/films/${filmId}`)
    return { ok: true }
  })
}

export async function makeThumbnail(filmId: string, episodeId: string) {
  const { supabase } = await requireAdmin()
  return attempt(async () => {
    const uid = await findEpisode(supabase, filmId, episodeId)
    if (!cf.isCloudflareUid(uid)) throw new Error('Thumbnail зөвхөн Cloudflare видеонд автоматаар үүснэ.')
    const { seconds } = await cf.getVideo(uid)
    const url = await storeImage(supabase, await cf.getThumbnail(uid, Math.round((seconds ?? 20) / 4)), 'image/jpeg')
    check(await supabase.from('films').update({ backdrop_url: url }).eq('id', filmId))
    revalidatePath('/', 'layout')
    return { ok: true }
  })
}

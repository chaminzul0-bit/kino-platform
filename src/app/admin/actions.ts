'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { confirmPayment } from '@/lib/payments'
import { deleteVideo, isCloudflareUid } from '@/lib/cloudflare'
import { requireAdmin } from './guard'
import { dbError } from './fields'

// Server action бүр нийтэд нээлттэй endpoint тул requireAdmin-аар шалгана. Доор нь RLS давхар хамгаална.

export type MovieInput = {
  slug: string
  title: string
  description: string | null
  poster_url: string | null
  trailer_url: string | null
  genre: string | null
  category_id: string | null
  release_year: number | null
  price: number | null
  license_type: string | null
  license_url: string | null
  attribution: string | null
  video: string
  minutes: number | null
  is_free: boolean
  publish: boolean
}

/** Файлууд Storage-д орсны дараа дуудагдана: кино + 1-р ангийг хадгална. */
export async function createMovie(input: MovieInput): Promise<{ id: string; warning?: string } | { error: string }> {
  const { supabase } = await requireAdmin()
  const { video, minutes, is_free, publish, ...film } = input
  if (!/^storage:[\w-]+\.(mp4|webm)$/.test(video)) return { error: 'Видео файл байршаагүй байна.' }

  const { data, error } = await supabase
    .from('films')
    .insert({ ...film, price: is_free ? null : film.price, is_published: false })
    .select('id')
    .single()
  if (error) return { error: dbError(error) }

  const { error: episodeError } = await supabase.from('episodes').insert({
    film_id: data.id,
    number: 1,
    title: film.title,
    video_uid: video,
    duration_seconds: minutes ? Math.round(minutes * 60) : null,
    is_free,
  })
  if (episodeError) {
    await supabase.from('films').delete().eq('id', data.id)
    return { error: dbError(episodeError) }
  }

  let warning: string | undefined
  if (publish) {
    const { error: publishError } = await supabase.from('films').update({ is_published: true }).eq('id', data.id)
    if (publishError) warning = `Кино ноорогоор хадгалагдлаа. ${dbError(publishError)}`
  }
  revalidatePath('/', 'layout')
  return { id: data.id, warning }
}

/** Жагсаалт эсвэл засах хуудас руу буцна. */
function back(formData: FormData, error?: string): never {
  const id = formData.get('film_id')
  const path = formData.get('from') === 'list' ? '/admin/films' : `/admin/films/${id}`
  revalidatePath('/', 'layout')
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : path)
}

export async function setPublished(formData: FormData) {
  const { supabase } = await requireAdmin()
  const { error } = await supabase
    .from('films')
    .update({ is_published: formData.get('publish') === '1' })
    .eq('id', formData.get('film_id'))
  // Лиценз, эрх, тоглуулах шалгалт дутуу бол өгөгдлийн сан татгалзана
  back(formData, error ? dbError(error) : undefined)
}

/** Киноны бүх ангийг Free эсвэл Premium болгоно. */
export async function setAccess(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = formData.get('film_id') as string
  const free = formData.get('free') === '1'
  if (!free) {
    const { data, error } = await supabase.rpc('admin_episode_videos', { p_film_id: id })
    if (error) back(formData, dbError(error))
    if ((data as { video_uid: string }[]).some((v) => /^https?:/i.test(v.video_uid)))
      back(formData, 'Энэ киноны видео нийтийн линктэй тул Premium болгох боломжгүй. Эхлээд видеог файлаар байршуулна уу.')
  }
  const { error } = await supabase.from('episodes').update({ is_free: free }).eq('film_id', id)
  back(formData, error ? dbError(error) : undefined)
}

export async function deleteFilm(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = formData.get('film_id') as string
  const { data: videos } = await supabase.rpc('admin_episode_videos', { p_film_id: id })
  // Санамсаргүй устгахаас сэргийлж нэрийг нь бичүүлнэ
  const { data, error } = await supabase
    .from('films')
    .delete()
    .eq('id', id)
    .eq('title', ((formData.get('confirm') as string) ?? '').trim())
    .select('poster_url, backdrop_url')
  if (error) back(formData, dbError(error))
  if (!data?.length) back(formData, 'Киноны нэр таарахгүй байна. Устгаагүй.')

  // Storage дахь файлуудыг цэвэрлэнэ (амжилтгүй бол зөвхөн зай эзэлнэ)
  const images = [data[0].poster_url, data[0].backdrop_url]
    .map((u: string | null) => u?.split('/storage/v1/object/public/posters/')[1])
    .filter((p): p is string => !!p)
  if (images.length) await supabase.storage.from('posters').remove(images)
  await removeVideos((videos ?? []) as { video_uid: string }[])
  revalidatePath('/', 'layout')
  redirect('/admin/films')
}

export async function deleteEpisode(formData: FormData) {
  const { supabase } = await requireAdmin()
  const episodeId = formData.get('episode_id') as string
  const { data } = await supabase.rpc('admin_episode_videos', { p_film_id: formData.get('film_id') })
  const { error } = await supabase.from('episodes').delete().eq('id', episodeId)
  if (error) back(formData, dbError(error))
  await removeVideos(((data ?? []) as { id: string; video_uid: string }[]).filter((v) => v.id === episodeId))
  back(formData)
}

async function removeVideos(videos: { video_uid: string }[]) {
  const paths = videos.filter((v) => v.video_uid.startsWith('storage:')).map((v) => v.video_uid.slice('storage:'.length))
  if (paths.length) await (await createClient()).storage.from('videos').remove(paths)
  for (const v of videos)
    if (isCloudflareUid(v.video_uid)) await deleteVideo(v.video_uid).catch((e) => console.error('cloudflare delete failed', e.message))
}

/** Төлөвийг гараар солихгүй: Botxon-оос дахин шалгуулна. */
export async function recheckPayment(formData: FormData) {
  await requireAdmin()
  const state = await confirmPayment(formData.get('payment_id') as string).catch(() => 'error')
  revalidatePath('/admin', 'layout')
  redirect(`/admin/payments?checked=${state}`)
}

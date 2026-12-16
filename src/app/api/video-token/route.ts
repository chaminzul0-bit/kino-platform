import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isCloudflareConfigured, signedToken } from '@/lib/cloudflare'
import { territoryAllows } from '@/lib/territory'

/** Линкийн хугацаа: киноны уртын 2 дахин, 1–6 цагийн хооронд (түр зогсоож үзэхэд хүрэлцэхүйц). */
const ttl = (duration: number | null | undefined) => Math.min(6 * 3600, Math.max(3600, (duration ?? 5400) * 2))

// Анги үнэгүй юу? → нэвтэрсэн үү? → захиалга хүчинтэй юу? → тэгвэл л линк өгнө.
export async function GET(req: Request) {
  const episodeId = new URL(req.url).searchParams.get('episodeId')
  if (!episodeId) return NextResponse.json({ error: 'episodeId алга' }, { status: 400 })

  const supabase = await createClient()
  // Эрхийг өгөгдлийн сан шалгана: video_uid зөвхөн access = 'ok' үед ирнэ
  const { data: episode, error } = await supabase
    .rpc('get_episode_video', { p_episode_id: episodeId })
    .maybeSingle<{ access: 'ok' | 'login' | 'subscribe' | 'not_found'; video_uid: string | null }>()
  if (error) return NextResponse.json({ error: 'video' }, { status: 500 })
  if (!episode?.video_uid) {
    const access = episode?.access ?? 'not_found'
    const status = { login: 401, subscribe: 402, not_found: 404, ok: 404 }[access]
    return NextResponse.json({ error: access }, { status })
  }

  // Лиценз зөвшөөрөөгүй улсад үзүүлэхгүй
  const { data: rights } = await supabase.from('episodes').select('duration_seconds, films(territory)').eq('id', episodeId).maybeSingle()
  const territory = (rights?.films as unknown as { territory: string | null } | null)?.territory
  if (!territoryAllows(territory, req.headers)) return NextResponse.json({ error: 'territory' }, { status: 451 })

  // Private bucket: богино хугацаатай signed URL. Нийтийн URL гэж байхгүй.
  if (episode.video_uid.startsWith('storage:')) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'video_not_configured' }, { status: 500 })
    }
    const { data } = await supabaseAdmin()
      .storage.from('videos')
      .createSignedUrl(episode.video_uid.slice('storage:'.length), ttl(rights?.duration_seconds))
    if (!data) return NextResponse.json({ error: 'video' }, { status: 500 })
    return NextResponse.json({ src: data.signedUrl }, { headers: { 'Cache-Control': 'private, no-store' } })
  }

  // Туршилтын горим: video_uid нь шууд HLS/MP4 линк байвал (жишээ кинонууд) шууд өгнө.
  if (/^https?:\/\//.test(episode.video_uid)) {
    return NextResponse.json({ src: episode.video_uid })
  }

  if (!isCloudflareConfigured()) return NextResponse.json({ error: 'video_not_configured' }, { status: 500 })

  // Cloudflare Stream: богино хугацаатай нууц линк
  try {
    const token = await signedToken(episode.video_uid, ttl(rights?.duration_seconds))
    return NextResponse.json(
      { src: `https://${process.env.CF_STREAM_DOMAIN}/${token}/manifest/video.m3u8` },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  } catch (e) {
    console.error('cloudflare token failed', (e as Error).message)
    return NextResponse.json({ error: 'video' }, { status: 500 })
  }
}

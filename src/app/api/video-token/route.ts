import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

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

  // Туршилтын горим: video_uid нь шууд HLS/MP4 линк байвал (жишээ кинонууд) шууд өгнө.
  if (/^https?:\/\//.test(episode.video_uid)) {
    return NextResponse.json({ src: episode.video_uid })
  }

  if (!process.env.CF_ACCOUNT_ID || !process.env.CF_STREAM_TOKEN) {
    return NextResponse.json({ error: 'video_not_configured' }, { status: 500 })
  }

  // Cloudflare Stream: 1 цагийн хугацаатай нууц линк
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream/${episode.video_uid}/token`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.CF_STREAM_TOKEN}` },
      body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
    }
  )
  const json = await res.json()
  if (!json.success) return NextResponse.json({ error: 'video' }, { status: 500 })

  return NextResponse.json({
    src: `https://${process.env.CF_STREAM_DOMAIN}/${json.result.token}/manifest/video.m3u8`,
  })
}

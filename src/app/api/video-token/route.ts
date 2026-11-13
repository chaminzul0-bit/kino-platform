import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Анги үнэгүй юу? → нэвтэрсэн үү? → захиалга хүчинтэй юу? → тэгвэл л линк өгнө.
export async function GET(req: Request) {
  const episodeId = new URL(req.url).searchParams.get('episodeId')
  if (!episodeId) return NextResponse.json({ error: 'episodeId алга' }, { status: 400 })

  const supabase = await createClient()
  const { data: episode } = await supabase
    .from('episodes')
    .select('video_uid, is_free')
    .eq('id', episodeId)
    .single()
  if (!episode) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  if (!episode.is_free) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'login' }, { status: 401 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('subscribed_until')
      .eq('id', user.id)
      .single()
    const active =
      profile?.subscribed_until && new Date(profile.subscribed_until) > new Date()
    if (!active) return NextResponse.json({ error: 'subscribe' }, { status: 402 })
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

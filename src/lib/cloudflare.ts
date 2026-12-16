import 'server-only'

export const isCloudflareConfigured = () =>
  Boolean(process.env.CF_ACCOUNT_ID && process.env.CF_STREAM_TOKEN && process.env.CF_STREAM_DOMAIN)
export const isCloudflareUid = (uid: string) => /^[a-f0-9]{32}$/.test(uid)

async function call(path: string, init: RequestInit = {}) {
  if (!isCloudflareConfigured())
    throw new Error('Cloudflare Stream тохируулаагүй байна: CF_ACCOUNT_ID, CF_STREAM_TOKEN, CF_STREAM_DOMAIN.')
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CF_STREAM_TOKEN}`, ...init.headers },
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  }).catch(() => null)
  if (!res) throw new Error('Cloudflare хариу өгсөнгүй. Дахин оролдоно уу.')
  return res
}
async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(`Cloudflare алдаа: ${body?.errors?.[0]?.message ?? res.status}`)
  return body.result
}

/** Браузер файлаа шууд Cloudflare руу илгээх нэг удаагийн TUS хаяг. API түлхүүр браузерт очихгүй. */
export async function createUpload(size: number, name: string) {
  const b64 = (s: string) => Buffer.from(s).toString('base64')
  const res = await call('?direct_user=true', {
    method: 'POST',
    headers: {
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(size),
      'Upload-Metadata': `name ${b64(name)},requiresignedurls,maxDurationSeconds ${b64('21600')}`,
    },
  })
  const url = res.headers.get('location')
  const uid = res.headers.get('stream-media-id')
  if (!res.ok || !url || !uid) throw new Error(`Cloudflare upload эхлүүлж чадсангүй (${res.status}).`)
  return { url, uid }
}

/** Cloudflare өөрөө эх сурвалжаас татна. */
export async function copyFromUrl(url: string, name: string) {
  const res = await call('/copy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, requireSignedURLs: true, meta: { name } }),
  })
  return (await json<{ uid: string }>(res)).uid
}

export type StreamVideo = {
  status: 'uploading' | 'processing' | 'ready' | 'failed'
  percent: number | null
  error: string | null
  seconds: number | null
  size: number | null
  resolution: string | null
}
export async function getVideo(uid: string): Promise<StreamVideo> {
  const v = await json<{
    readyToStream: boolean
    requireSignedURLs: boolean
    duration: number
    size: number
    input?: { width: number; height: number }
    status: { state: string; pctComplete?: string; errorReasonText?: string }
  }>(await call(`/${uid}`))
  const base = {
    percent: v.status.pctComplete ? Math.round(Number(v.status.pctComplete)) : null,
    seconds: v.duration > 0 ? Math.round(v.duration) : null,
    size: v.size > 0 ? v.size : null,
    resolution: v.input && v.input.width > 0 ? `${v.input.width}x${v.input.height}` : null,
  }
  if (v.status.state === 'error') return { ...base, status: 'failed', error: v.status.errorReasonText ?? 'Видеог боловсруулж чадсангүй.' }
  // Хамгаалалтгүй видеог хэзээ ч бэлэн гэж үзэхгүй
  if (!v.requireSignedURLs) return { ...base, status: 'failed', error: 'Видео нийтэд нээлттэй байна: Cloudflare дээр Require Signed URLs-ийг асаана уу.' }
  if (v.readyToStream && v.status.state === 'ready') return { ...base, status: 'ready', error: null }
  return { ...base, status: v.status.state === 'pendingupload' ? 'uploading' : 'processing', error: null }
}

export async function signedToken(uid: string, seconds = 3600) {
  const res = await call(`/${uid}/token`, { method: 'POST', body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }) })
  return (await json<{ token: string }>(res)).token
}

export async function getThumbnail(uid: string, at: number) {
  const res = await fetch(
    `https://${process.env.CF_STREAM_DOMAIN}/${await signedToken(uid, 300)}/thumbnails/thumbnail.jpg?time=${at}s&height=720`,
    { signal: AbortSignal.timeout(20_000) }
  )
  if (!res.ok) throw new Error(`Cloudflare зураг үүсгэж чадсангүй (${res.status}).`)
  return res.arrayBuffer()
}

export const deleteVideo = async (uid: string) => {
  const res = await call(`/${uid}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(`Cloudflare видеог устгаж чадсангүй (${res.status}).`)
}

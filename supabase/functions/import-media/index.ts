// Нээлттэй лицензтэй кино, постерыг эх сурвалжаас нь шууд Supabase Storage руу зөөнө (TUS resumable upload).
// Service role key зөвхөн энд, Supabase-ийн серверт байна. Дуудагч зөвхөн токен мэднэ; энд токены sha256 л байна.
// TOKEN_SHA256 хоосон үед функц хаалттай.
const TOKEN_SHA256 = ''
const HOSTS = ['upload.wikimedia.org', 'thumb.wikimedia.org', 'archive.org']
const BUCKETS: Record<string, RegExp> = {
  videos: /^free\/[a-z0-9-]+\.(mp4|webm)$/,
  posters: /^free\/[a-z0-9-]+\.(jpg|png)$/,
}
const MAX = 50 * 1024 * 1024 // Free багцын нэг файлын хязгаар
const CHUNK = 6 * 1024 * 1024 // Supabase TUS зөвхөн 6 MB хэсэг авна
const BUDGET_MS = 100_000 // функцийн хугацаа дуусахаас өмнө зогсож, үлдсэнийг дараагийн дуудлагад үргэлжлүүлнэ

const URL_ = Deno.env.get('SUPABASE_URL')!
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const auth = { apikey: KEY, authorization: `Bearer ${KEY}` }
const TUS = `${URL_}/storage/v1/upload/resumable`
const ua = { 'user-agent': 'film-import/1.0' }
const json = (o: unknown, status = 200) => Response.json(o, { status })
const b64 = (s: string) => btoa(s)

Deno.serve(async (req) => {
  const token = req.headers.get('x-import-token') ?? ''
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
  const hex = [...digest].map((x) => x.toString(16).padStart(2, '0')).join('')
  if (!TOKEN_SHA256 || hex !== TOKEN_SHA256) return json({ error: 'forbidden' }, 403)

  const started = Date.now()
  const { source, bucket, path, type, upload } = await req.json()
  const src = URL.parse(source)
  if (!src || src.protocol !== 'https:' || !HOSTS.includes(src.hostname)) return json({ error: 'source not allowed' }, 400)
  if (!Object.hasOwn(BUCKETS, bucket) || !BUCKETS[bucket].test(path)) return json({ error: 'bad path' }, 400)

  // Давхар upload хийхгүй
  const found = await fetch(`${URL_}/storage/v1/object/info/${bucket}/${path}`, { headers: auth })
  if (found.ok) return json({ done: true, existed: true, size: (await found.json()).size })
  await found.body?.cancel()

  let location: string | null = null
  let offset = 0
  let total = 0
  if (upload) {
    // Тасарсан upload-ыг үргэлжлүүлэх
    if (typeof upload !== 'string' || !/^[\w=-]+$/.test(upload)) return json({ error: 'bad upload' }, 400)
    const head = await fetch(`${TUS}/${upload}`, { method: 'HEAD', headers: { ...auth, 'tus-resumable': '1.0.0' } })
    if (head.ok) {
      location = `${TUS}/${upload}`
      offset = Number(head.headers.get('upload-offset'))
      total = Number(head.headers.get('upload-length'))
    }
  }

  const res = await fetch(src, { headers: offset ? { ...ua, range: `bytes=${offset}-` } : ua })
  if (!res.ok || !res.body || (offset && res.status !== 206))
    return json({ error: `source ${res.status}`, retryAfter: res.headers.get('retry-after'), upload: location && upload }, 502)

  if (!location) {
    total = Number(res.headers.get('content-length'))
    if (!total || total > MAX) {
      await res.body.cancel()
      return json({ error: 'size', size: total }, 413)
    }
    const meta = { bucketName: bucket, objectName: path, contentType: type, cacheControl: '31536000' }
    const made = await fetch(TUS, {
      method: 'POST',
      headers: {
        ...auth,
        'tus-resumable': '1.0.0',
        'x-upsert': 'false',
        'upload-length': String(total),
        'upload-metadata': Object.entries(meta).map(([k, v]) => `${k} ${b64(v)}`).join(','),
      },
    })
    if (made.status !== 201) {
      await res.body.cancel()
      return json({ error: `storage ${made.status}`, detail: (await made.text()).slice(0, 300) }, 502)
    }
    location = `${TUS}/${made.headers.get('location')!.split('/').pop()}`
  }
  const id = location.split('/').pop()

  const reader = res.body.getReader()
  const buf = new Uint8Array(CHUNK)
  let fill = 0
  const flush = async () => {
    const r = await fetch(location!, {
      method: 'PATCH',
      headers: {
        ...auth,
        'tus-resumable': '1.0.0',
        'upload-offset': String(offset),
        'content-type': 'application/offset+octet-stream',
      },
      body: buf.slice(0, fill),
    })
    if (r.status !== 204) throw new Error(`storage ${r.status} ${(await r.text()).slice(0, 200)}`)
    offset = Number(r.headers.get('upload-offset'))
    fill = 0
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      for (let i = 0; value && i < value.length; ) {
        const n = Math.min(CHUNK - fill, value.length - i)
        buf.set(value.subarray(i, i + n), fill)
        fill += n
        i += n
        if (fill === CHUNK) {
          await flush()
          if (Date.now() - started > BUDGET_MS && offset < total) {
            await reader.cancel()
            return json({ done: false, upload: id, offset, total })
          }
        }
      }
      if (done) break
    }
    if (fill) await flush()
    return json({ done: offset === total, upload: id, offset, total })
  } catch (e) {
    return json({ error: String(e), upload: id, offset, total }, 502)
  }
})

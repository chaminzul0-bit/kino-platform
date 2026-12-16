// PRIME киног эх сурвалжаас нь Supabase Storage руу зөөж, шалгаад нийтэлнэ.
// Нэг дуудлага = нэг кино. Юуг хаанаас авахыг зөвхөн import_items хүснэгтээс уншина (дуудагч URL өгөхгүй).
// Эрх: админ хэрэглэгчийн JWT, эсвэл import_tokens дахь хугацаатай токен. Service role key зөвхөн энд байна.
const MAX_FILE = 50 * 1024 * 1024 // Supabase Free: нэг файл
const MAX_STORAGE = 950_000_000 // Supabase Free: 1 GB. Дөхвөл зогсоно
const CHUNK = 6 * 1024 * 1024 // Supabase TUS зөвхөн 6 MB хэсэг авна
const BUDGET_MS = 100_000

const BASE = Deno.env.get('SUPABASE_URL')!
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const auth = { apikey: KEY, authorization: `Bearer ${KEY}` }
const TUS = `${BASE}/storage/v1/upload/resumable`
const UA = { 'user-agent': 'film-import/1.0' }
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-import-token',
}
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: CORS })

// deno-lint-ignore no-explicit-any
async function rest(path: string, method = 'GET', body?: unknown, prefer = 'return=representation'): Promise<any> {
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json', prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`db ${r.status} ${text.slice(0, 200)}`)
  return text ? JSON.parse(text) : null
}

async function allowed(req: Request) {
  const token = req.headers.get('x-import-token')
  if (token) {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
    const hash = [...d].map((x) => x.toString(16).padStart(2, '0')).join('')
    const rows = await rest(`import_tokens?hash=eq.${hash}&expires_at=gt.${new Date().toISOString()}&select=hash`)
    return rows.length === 1 ? 'token' : null
  }
  const bearer = req.headers.get('authorization')
  if (!bearer) return null
  const r = await fetch(`${BASE}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY')!, authorization: bearer, 'content-type': 'application/json' },
    body: '{}',
  })
  return r.ok && (await r.json()) === true ? 'admin' : null
}

const objectSize = async (bucket: string, path: string) => {
  const r = await fetch(`${BASE}/storage/v1/object/info/${bucket}/${path}`, { headers: auth })
  const body = await r.json().catch(() => null)
  return r.ok ? Number(body.size) : null
}

class Retry extends Error {
  constructor(message: string, public after = 20) {
    super(message)
  }
}

/** Видео жинхэнэ эсэхийг эхний хэсгээс нь шалгана. */
function inspect(head: Uint8Array) {
  const s = new TextDecoder('latin1').decode(head.subarray(0, 262144))
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    const codec = s.match(/V_(VP8|VP9)/)?.[1]
    if (codec) return { mime: 'video/webm', codec }
  }
  if (s.slice(4, 8) === 'ftyp' && s.includes('avc1')) return { mime: 'video/mp4', codec: 'H.264' }
  throw new Error('Видеоны формат танигдсангүй эсвэл браузер дэмжихгүй кодектой')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  const who = req.method === 'POST' ? await allowed(req) : null
  if (!who) return json({ error: 'forbidden' }, 403)
  const { id, items } = await req.json().catch(() => ({}))
  if (items && who === 'token') {
    // Дараалалд нэмэх. Эх сурвалжийн хост, лицензийн төрлийг хүснэгтийн check шалгана; давхардсаныг алгасна
    try {
      const added = await rest('import_items?on_conflict=slug&select=id', 'POST', items, 'resolution=ignore-duplicates,return=representation')
      return json({ added: added.length })
    } catch (e) {
      return json({ error: String(e) }, 400)
    }
  }
  if (!/^[0-9a-f-]{36}$/.test(id ?? '')) return json({ error: 'bad id' }, 400)

  const started = Date.now()
  const [item] = await rest('rpc/claim_import', 'POST', { p_id: id })
  if (!item) return json({ status: 'busy' }, 409)
  const save = (patch: Record<string, unknown>) =>
    rest(`import_items?id=eq.${id}`, 'PATCH', { ...patch, updated_at: new Date().toISOString() }, 'return=minimal')
  const log = (event: string, detail?: string) => rest('import_events', 'POST', { item_id: id, event, detail }, 'return=minimal')

  try {
    const ext = item.video_url.endsWith('.mp4') ? 'mp4' : 'webm'
    const path = `prime/${item.slug}.${ext}`
    let info = item.video_codec ? { mime: item.mime_type, codec: item.video_codec } : null
    let total = Number(item.bytes_total) || 0

    if ((await objectSize('videos', path)) === null) {
      let offset = 0
      let ref: string | null = null
      if (item.upload_ref && info) {
        const h = await fetch(`${TUS}/${item.upload_ref}`, { method: 'HEAD', headers: { ...auth, 'tus-resumable': '1.0.0' } })
        if (h.ok) {
          ref = item.upload_ref
          offset = Number(h.headers.get('upload-offset'))
        }
      }
      const res = await fetch(item.video_url, { headers: offset ? { ...UA, range: `bytes=${offset}-` } : UA })
      if (!res.ok || !res.body || (offset && res.status !== 206)) {
        await res.body?.cancel()
        throw new Retry(`Эх сурвалж ${res.status} хариу өглөө`, Number(res.headers.get('retry-after')) || 20)
      }
      const reader = res.body.getReader()
      if (!offset) {
        total = Number(res.headers.get('content-length'))
        const used = Number(await rest('rpc/storage_used', 'POST', {}))
        const problem = !total
          ? 'Файлын хэмжээ тодорхойгүй'
          : total > MAX_FILE
            ? 'Файл 50 MB-аас том'
            : used + total > MAX_STORAGE
              ? `Storage багтаамж хүрэхгүй: ${Math.round(used / 1e6)} MB ашигласан, ${Math.round(total / 1e6)} MB хэрэгтэй`
              : null
        if (problem) {
          await reader.cancel()
          throw new Error(problem)
        }
      }

      const buf = new Uint8Array(CHUNK)
      let fill = 0
      const flush = async () => {
        if (!ref) {
          info = inspect(buf.subarray(0, fill))
          const meta = { bucketName: 'videos', objectName: path, contentType: info.mime, cacheControl: '31536000' }
          const made = await fetch(TUS, {
            method: 'POST',
            headers: {
              ...auth,
              'tus-resumable': '1.0.0',
              'x-upsert': 'false',
              'upload-length': String(total),
              'upload-metadata': Object.entries(meta).map(([k, v]) => `${k} ${btoa(v)}`).join(','),
            },
          })
          if (made.status !== 201) throw new Error(`storage ${made.status} ${(await made.text()).slice(0, 200)}`)
          ref = made.headers.get('location')!.split('/').pop()!
          await save({ upload_ref: ref, bytes_total: total, video_codec: info.codec, mime_type: info.mime })
        }
        const r = await fetch(`${TUS}/${ref}`, {
          method: 'PATCH',
          headers: {
            ...auth,
            'tus-resumable': '1.0.0',
            'upload-offset': String(offset),
            'content-type': 'application/offset+octet-stream',
          },
          body: buf.slice(0, fill),
        })
        if (r.status !== 204) throw new Retry(`storage ${r.status}`)
        offset = Number(r.headers.get('upload-offset'))
        fill = 0
        await save({ bytes_done: offset })
      }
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
              await save({ status: 'verified' })
              return json({ status: 'partial', bytes_done: offset, bytes_total: total })
            }
          }
        }
        if (done) break
      }
      if (fill) await flush()
      if (offset !== total) throw new Retry('Татсан файл дутуу байна')
      await save({ downloaded_at: new Date().toISOString() })
    }

    // Upload бүрэн эсэхийг Storage-оос өөрөөс нь шалгана
    const stored = await objectSize('videos', path)
    if (!stored || stored !== total || !info) throw new Error(`Storage дахь хэмжээ зөрж байна: ${stored} ≠ ${total}`)
    await save({ status: 'uploaded', uploaded_at: new Date().toISOString(), bytes_done: stored })

    const poster = `prime/${item.slug}.jpg`
    if ((await objectSize('posters', poster)) === null) {
      const r = await fetch(item.poster_url, { headers: UA })
      if (!r.ok) throw new Retry(`Постер ${r.status}`, Number(r.headers.get('retry-after')) || 20)
      const bytes = new Uint8Array(await r.arrayBuffer())
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.length > 5_000_000) throw new Error('Постер JPEG биш байна')
      const up = await fetch(`${BASE}/storage/v1/object/posters/${poster}`, {
        method: 'POST',
        headers: { ...auth, 'content-type': 'image/jpeg', 'cache-control': 'max-age=31536000' },
        body: bytes,
      })
      if (!up.ok) throw new Error(`Постер upload ${up.status}`)
    }
    const posterUrl = `${BASE}/storage/v1/object/public/posters/${poster}`

    // Бүртгэх. slug давхардвал одоо байгаа киног хэзээ ч дарж бичихгүй
    const [taken] = await rest(`films?slug=eq.${item.slug}&select=id`)
    if (taken && taken.id !== item.film_id) throw new Error('Ийм нэртэй кино сайтад аль хэдийн байна')
    let filmId = taken?.id
    if (!filmId) {
      const [film] = await rest('films', 'POST', {
        ...item.film,
        slug: item.slug,
        title: item.title,
        poster_url: posterUrl,
        backdrop_url: posterUrl,
        source_url: item.source_url,
        license_type: item.license_type,
        license_url: item.license_url,
        in_prime: true,
        is_published: false,
      })
      filmId = film.id
      await save({ film_id: filmId })
    }
    await rest('episodes?on_conflict=film_id,number', 'POST', {
      film_id: filmId,
      number: 1,
      video_uid: `storage:${path}`,
      duration_seconds: item.duration_seconds,
      is_free: true,
      file_size: stored,
      mime_type: info.mime,
      video_codec: info.codec,
      resolution: item.resolution,
    }, 'resolution=ignore-duplicates,return=minimal')
    await rest(`films?id=eq.${filmId}`, 'PATCH', { is_published: true }, 'return=minimal')
    await save({ status: 'published', published_at: new Date().toISOString(), upload_ref: null })
    await log('published', `${(stored / 1e6).toFixed(1)} MB`)
    return json({ status: 'published', bytes_total: stored })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await save({ status: 'failed', error: message }).catch(() => {})
    await log('failed', message).catch(() => {})
    return json({ status: 'failed', error: message, retry_after: e instanceof Retry ? e.after : null })
  }
})

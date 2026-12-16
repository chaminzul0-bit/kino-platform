import { createClient } from '@/lib/supabase/client'

export type Bucket = 'posters' | 'subtitles' | 'videos'

const TYPES: Record<Bucket, string[]> = {
  posters: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  videos: ['video/mp4', 'video/webm'],
  subtitles: ['vtt'],
}
const MAX_SMALL = 5 * 1024 * 1024

const extension = (file: File) => file.name.split('.').pop()?.toLowerCase() ?? ''

/** Файл тохирохгүй бол шалтгааныг, тохирвол null буцаана. */
export function checkFile(bucket: Bucket, file: File): string | null {
  if (bucket === 'subtitles' ? extension(file) !== 'vtt' : !TYPES[bucket].includes(file.type))
    return { posters: 'Зөвхөн JPG, PNG, WebP, AVIF зураг оруулна.', videos: 'Зөвхөн MP4 эсвэл WebM видео оруулна.', subtitles: 'Зөвхөн .vtt хадмал оруулна.' }[bucket]
  if (bucket !== 'videos' && file.size > MAX_SMALL) return 'Файл 5MB-аас бага байх ёстой.'
  return null
}

/**
 * Supabase Storage руу шууд байршуулна (XHR: явцын хувь авахын тулд). Эрхийг RLS шалгана: зөвхөн админ.
 * posters, subtitles → нийтийн линк; videos → "storage:<зам>" (нийтийн линк гэж байхгүй).
 */
export async function uploadFile(bucket: Bucket, file: File, onProgress: (percent: number) => void): Promise<string> {
  const invalid = checkFile(bucket, file)
  if (invalid) throw new Error(invalid)

  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) throw new Error('Нэвтрэлт дууссан байна. Дахин нэвтэрнэ үү.')

  const path = `${crypto.randomUUID()}.${extension(file)}`
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${path}`)
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`)
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    xhr.setRequestHeader('Content-Type', bucket === 'subtitles' ? 'text/vtt' : file.type)
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000')
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
    xhr.onerror = () => reject(new Error('Холболт тасарлаа. Дахин оролдоно уу.'))
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()
      let message = `алдаа ${xhr.status}`
      try {
        message = JSON.parse(xhr.responseText).message ?? message
      } catch {}
      if (xhr.status === 413 || /maximum allowed size/i.test(message))
        message = 'файл Supabase Storage-ийн хэмжээний хязгаараас том байна (Free багцад 50MB)'
      else if (/row-level security|unauthorized/i.test(message)) message = 'зөвхөн админ байршуулах эрхтэй'
      reject(new Error(`Байршуулж чадсангүй: ${message}.`))
    }
    xhr.send(file)
  })
  return bucket === 'videos' ? `storage:${path}` : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

const CHUNK = 50 * 1024 * 1024 // Cloudflare: 256 KiB-д хуваагддаг, 5 MB-аас их

/** Cloudflare-ийн нэг удаагийн TUS хаяг руу хэсэгчлэн илгээнэ. Тасарвал хаана хүрснийг асууж үргэлжлүүлнэ. */
export async function uploadTus(url: string, file: File, onProgress: (percent: number) => void) {
  let offset = 0
  let retries = 0
  while (offset < file.size) {
    try {
      offset = await new Promise<number>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PATCH', url)
        xhr.setRequestHeader('Tus-Resumable', '1.0.0')
        xhr.setRequestHeader('Upload-Offset', String(offset))
        xhr.setRequestHeader('Content-Type', 'application/offset+octet-stream')
        xhr.upload.onprogress = (e) => onProgress(Math.round(((offset + e.loaded) / file.size) * 100))
        xhr.onerror = () => reject(new Error('холболт тасарлаа'))
        xhr.onload = () =>
          xhr.status === 204 ? resolve(Number(xhr.getResponseHeader('Upload-Offset')) || offset + CHUNK) : reject(new Error(`алдаа ${xhr.status}`))
        xhr.send(file.slice(offset, offset + CHUNK))
      })
      retries = 0
    } catch (e) {
      if (++retries > 4) throw new Error(`Cloudflare руу байршуулж чадсангүй: ${(e as Error).message}.`)
      await new Promise((r) => setTimeout(r, retries * 3000))
      const head = await fetch(url, { method: 'HEAD', headers: { 'Tus-Resumable': '1.0.0' } }).catch(() => null)
      if (head?.ok) offset = Number(head.headers.get('Upload-Offset')) || 0
    }
  }
}

'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Props = {
  name: string
  label: string
  bucket: 'posters' | 'subtitles' | 'videos'
  required?: boolean
  placeholder?: string
  defaultValue?: string
}

/** Линк бичих эсвэл файл сонгож Supabase Storage руу шууд байршуулах талбар (эрхийг RLS шалгана). */
export default function UploadField({ name, label, bucket, placeholder, required, defaultValue = '' }: Props) {
  const [url, setUrl] = useState(defaultValue)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isImage = bucket === 'posters'
  const isVideo = bucket === 'videos'

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setError(null)
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (isVideo && !['video/mp4', 'video/webm'].includes(file.type)) return setError('Зөвхөн MP4 эсвэл WebM видео оруулна.')
    if (bucket === 'subtitles' && ext !== 'vtt') return setError('Зөвхөн .vtt хадмал оруулна.')
    if (!isVideo && file.size > 5 * 1024 * 1024) return setError('Файл 5MB-аас бага байх ёстой.')
    setBusy(true)
    const storage = createClient().storage.from(bucket)
    const path = `${crypto.randomUUID()}.${ext}`
    const { error } = await storage.upload(path, file, {
      contentType: isImage || isVideo ? file.type : 'text/vtt',
      cacheControl: '31536000',
    })
    setBusy(false)
    input.value = ''
    if (error)
      return setError(
        /maximum allowed size/i.test(error.message)
          ? 'Файл Supabase-ийн зөвшөөрсөн хэмжээнээс том байна (Free багцад 50MB).'
          : `Байршуулж чадсангүй: ${error.message}`
      )
    // Видео private: нийтийн линк үүсгэхгүй, зөвхөн замыг хадгална
    if (isVideo) return setUrl(`storage:${path}`)
    setUrl(storage.getPublicUrl(path).data.publicUrl)
  }

  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm">{label}</span>
        <input name={name} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={placeholder} required={required} className="field" />
      </label>
      <input
        type="file"
        aria-label={`${label} — файл сонгох`}
        accept={isImage ? 'image/jpeg,image/png,image/webp,image/avif' : isVideo ? 'video/mp4,video/webm' : '.vtt'}
        onChange={upload}
        disabled={busy}
        className="mt-2 block w-full text-sm text-mist"
      />
      {busy && <p role="status" className="mt-1 text-sm text-mist">Байршуулж байна… Хуудсаа хаалгүй хүлээнэ үү.</p>}
      {error && <p role="alert" className="mt-1 text-sm text-ember">{error}</p>}
    </div>
  )
}

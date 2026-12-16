'use client'
import { useState } from 'react'
import { uploadFile, type Bucket } from '@/lib/upload'

type Props = {
  name: string
  label: string
  bucket: Bucket
  required?: boolean
  placeholder?: string
  defaultValue?: string
}

const ACCEPT: Record<Bucket, string> = {
  posters: 'image/jpeg,image/png,image/webp,image/avif',
  videos: 'video/mp4,video/webm',
  subtitles: '.vtt',
}

/** Линк бичих эсвэл файл сонгож Supabase Storage руу шууд байршуулах талбар (эрхийг RLS шалгана). */
export default function UploadField({ name, label, bucket, placeholder, required, defaultValue = '' }: Props) {
  const [url, setUrl] = useState(defaultValue)
  const [percent, setPercent] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setError(null)
    setPercent(0)
    try {
      setUrl(await uploadFile(bucket, file, setPercent))
    } catch (e) {
      setError((e as Error).message)
    }
    setPercent(null)
    input.value = ''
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
        accept={ACCEPT[bucket]}
        onChange={upload}
        disabled={percent !== null}
        className="mt-2 block w-full text-sm text-mist"
      />
      {percent !== null && (
        <p role="status" className="mt-1 text-sm text-mist">Байршуулж байна… {percent}%. Хуудсаа хаалгүй хүлээнэ үү.</p>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-ember">{error}</p>}
    </div>
  )
}

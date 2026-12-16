export type Film = {
  id: string
  slug: string
  title: string
  original_title: string | null
  description: string | null
  poster_url: string | null
  backdrop_url: string | null
  genre: string | null
  license_type: string | null
  license_url: string | null
  license_proof_url: string | null
  attribution: string | null
  category_id: string | null
  price: number | null
  is_dubbed: boolean
  trailer_url: string | null
  release_year: number | null
  source_url: string | null
  language: string | null
  in_prime: boolean
  description_en: string | null
  country: string | null
  director: string | null
  cast_names: string | null
  is_published: boolean
  created_at: string
}

export type Episode = {
  id: string
  film_id: string
  number: number
  title: string | null
  video_uid: string
  duration_seconds: number | null
  subtitle_url: string | null
  is_free: boolean
}

export const formatDuration = (s: number | null) => {
  if (!s) return ''
  const m = Math.round(s / 60)
  return `${m} мин`
}

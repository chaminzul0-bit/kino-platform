import 'server-only'

// Зөвхөн мэдээлэл, зураг. TMDB видео түгээх эрх өгдөггүй.
const API = 'https://api.themoviedb.org/3'
export const TMDB_IMAGE = 'https://image.tmdb.org/t/p'
export const isTmdbConfigured = () => Boolean(process.env.TMDB_API_TOKEN)

const GENRES: Record<number, string> = {
  28: 'Тулаант', 12: 'Адал явдалт', 16: 'Хүүхэлдэйн кино', 35: 'Инээдэм', 80: 'Гэмт хэрэг', 99: 'Баримтат', 18: 'Драм',
  10751: 'Гэр бүлийн', 14: 'Уран зөгнөл', 36: 'Түүхэн', 27: 'Аймшиг', 10402: 'Хөгжимт', 9648: 'Нууцлаг', 10749: 'Романтик',
  878: 'Шинжлэх ухааны зөгнөлт', 10770: 'Телевизийн кино', 53: 'Триллер', 10752: 'Дайны', 37: 'Вестерн',
}
const names = new Intl.DisplayNames(['mn'], { type: 'region' })
const country = (code?: string) => (code === 'US' ? 'АНУ' : code ? (names.of(code) ?? code) : null)

async function get<T>(path: string, params: Record<string, string>): Promise<T> {
  if (!isTmdbConfigured()) throw new Error('TMDB_API_TOKEN тохируулаагүй байна (Vercel → Environment Variables).')
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_API_TOKEN}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!res) throw new Error('TMDB хариу өгсөнгүй. Дахин оролдоно уу.')
  if (res.status === 401) throw new Error('TMDB_API_TOKEN буруу байна.')
  if (res.status === 404) throw new Error('TMDB дээр ийм кино алга.')
  if (!res.ok) throw new Error(`TMDB алдаа (${res.status}).`)
  return res.json()
}

type Raw = { id: number; title: string; original_title: string; overview: string; release_date?: string; poster_path: string | null; vote_average: number }
type Detail = Raw & {
  runtime: number | null
  genres: { id: number; name: string }[]
  origin_country?: string[]
  production_countries: { iso_3166_1: string }[]
  credits: { cast: { name: string }[]; crew: { name: string; job: string }[] }
  videos: { results: { key: string; site: string; type: string; official: boolean }[] }
  images: { posters: { file_path: string }[]; backdrops: { file_path: string }[] }
}
export type TmdbHit = { id: number; title: string; year: string; overview: string; poster: string | null; rating: number }
export type TmdbMovie = {
  id: number
  title: string
  original_title: string
  description: string | null
  description_en: string | null
  year: number | null
  genre: string | null
  rating: number | null
  runtime: number | null
  country: string | null
  director: string | null
  cast: string | null
  trailer: string | null
  posters: string[]
  backdrop: string | null
}

export async function searchTmdb(query: string): Promise<TmdbHit[]> {
  const { results } = await get<{ results: Raw[] }>('/search/movie', { query, language: 'en-US', include_adult: 'false' })
  return results.slice(0, 12).map((m) => ({
    id: m.id, title: m.title, year: m.release_date?.slice(0, 4) ?? '', overview: m.overview, poster: m.poster_path, rating: m.vote_average,
  }))
}

/** Монгол орчуулга байвал монголоор, үгүй бол англиар. */
export async function getTmdbMovie(id: number): Promise<TmdbMovie> {
  const [en, mn] = await Promise.all([
    get<Detail>(`/movie/${id}`, { language: 'en-US', append_to_response: 'credits,videos,images', include_image_language: 'en,null' }),
    get<{ translations: { iso_639_1: string; data: { title: string; overview: string } }[] }>(`/movie/${id}/translations`, {}).then(
      (t) => t.translations.find((x) => x.iso_639_1 === 'mn')?.data
    ),
  ])
  const youtube = en.videos.results.filter((v) => v.site === 'YouTube' && v.type === 'Trailer')
  const trailer = youtube.find((v) => v.official) ?? youtube[0]
  const posters = [en.poster_path, ...en.images.posters.map((p) => p.file_path)].filter((p): p is string => !!p)
  return {
    id: en.id,
    title: mn?.title || en.title,
    original_title: en.original_title,
    description: mn?.overview || en.overview || null,
    description_en: mn?.overview ? en.overview || null : null,
    year: Number(en.release_date?.slice(0, 4)) || null,
    genre: en.genres[0] ? (GENRES[en.genres[0].id] ?? en.genres[0].name) : null,
    rating: en.vote_average ? Math.round(en.vote_average * 10) / 10 : null,
    runtime: en.runtime || null,
    country: country(en.origin_country?.[0] ?? en.production_countries[0]?.iso_3166_1),
    director: en.credits.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ') || null,
    cast: en.credits.cast.slice(0, 6).map((c) => c.name).join(', ') || null,
    trailer: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    posters: [...new Set(posters)].slice(0, 12),
    backdrop: en.images.backdrops[0]?.file_path ?? null,
  }
}

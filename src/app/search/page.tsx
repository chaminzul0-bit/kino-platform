import FilmCard from '@/components/FilmCard'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Хайх' }

export default async function SearchPage({ searchParams }: PageProps<'/search'>) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.trim() : ''
  let films: {
    id: string
    slug: string
    title: string
    poster_url: string | null
    genre: string | null
    episodes: { is_free: boolean }[]
  }[] = []
  if (query) {
    const supabase = await createClient()
    const safe = query.replace(/[%,()]/g, ' ')
    const { data, error } = await supabase
      .from('films')
      .select('id, slug, title, poster_url, genre, episodes(is_free)')
      .eq('is_published', true)
      .or(`title.ilike.%${safe}%,original_title.ilike.%${safe}%,genre.ilike.%${safe}%`)
      .limit(40)
    if (error) throw new Error(error.message)
    films = data ?? []
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <form action="/search" role="search">
        <label htmlFor="q" className="sr-only">
          Кино хайх
        </label>
        <input
          id="q"
          name="q"
          defaultValue={query}
          autoFocus
          placeholder="Киноны нэр, төрөл…"
          className="w-full border-b-2 border-ridge bg-transparent pb-3 font-display text-2xl font-bold placeholder:text-mist/60 focus:border-gold focus:outline-none sm:text-4xl"
        />
      </form>
      {query && (
        <p className="mt-6 text-sm text-mist">
          {films.length > 0 ? `«${query}» — ${films.length} кино олдлоо` : `«${query}» нэртэй кино олдсонгүй. Өөр үгээр хайгаад үзээрэй.`}
        </p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
        {films.map((f) => (
          <FilmCard key={f.id} film={f} />
        ))}
      </div>
    </main>
  )
}

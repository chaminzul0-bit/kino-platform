import Link from 'next/link'
import { Chip, Chips } from '@/components/Chips'
import FilmCard from '@/components/FilmCard'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Бүх кино' }

const ACCESS = { free: 'Үнэгүй', premium: 'Premium' } as const

export default async function BrowsePage({ searchParams }: PageProps<'/browse'>) {
  const sp = await searchParams
  const pick = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const current = { category: pick('category'), genre: pick('genre'), access: pick('access') }

  const supabase = await createClient()
  const [{ data, error }, { data: categories }] = await Promise.all([
    supabase
      .from('films')
      .select('id, slug, title, poster_url, genre, category_id, episodes(is_free)')
      .eq('is_published', true)
      .order('created_at', { ascending: false }),
    supabase.from('categories').select('id, slug, name').order('sort'),
  ])
  if (error) throw new Error(error.message)
  const films = data ?? []
  const genres = [...new Set(films.map((f) => f.genre).filter(Boolean))] as string[]
  const used = (categories ?? []).filter((c) => films.some((f) => f.category_id === c.id))
  const category = used.find((c) => c.slug === current.category)

  const shown = films.filter((f) => {
    const premium = f.episodes.some((e) => !e.is_free)
    return (
      (!current.category || (category && f.category_id === category.id)) &&
      (!current.genre || f.genre === current.genre) &&
      (!current.access || (current.access === 'premium') === premium)
    )
  })

  const href = (patch: Partial<typeof current>) => {
    const q = new URLSearchParams(Object.entries({ ...current, ...patch }).filter(([, v]) => v)).toString()
    return q ? `/browse?${q}` : '/browse'
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">{category?.name ?? (current.access === 'free' ? 'Үнэгүй кино' : 'Бүх кино')}</h1>
      <div className="mt-5 space-y-2">
        <Chips label="Ангилал">
          <Chip href={href({ category: '' })} active={!current.category}>
            Бүгд
          </Chip>
          {used.map((c) => (
            <Chip key={c.id} href={href({ category: c.slug })} active={current.category === c.slug}>
              {c.name}
            </Chip>
          ))}
        </Chips>
        <Chips label="Төрөл ба үнэ">
          {(Object.keys(ACCESS) as (keyof typeof ACCESS)[]).map((a) => (
            <Chip key={a} href={href({ access: current.access === a ? '' : a })} active={current.access === a}>
              {ACCESS[a]}
            </Chip>
          ))}
          {genres.map((g) => (
            <Chip key={g} href={href({ genre: current.genre === g ? '' : g })} active={current.genre === g}>
              {g}
            </Chip>
          ))}
        </Chips>
      </div>
      {shown.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map((f) => (
            <FilmCard key={f.id} film={f} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-ridge p-10 text-center">
          <p className="text-mist">Энэ шүүлтүүрт тохирох кино алга.</p>
          <Link href="/browse" className="btn btn-ghost mt-4">
            Шүүлтүүр цэвэрлэх
          </Link>
        </div>
      )}
    </main>
  )
}

import Link from 'next/link'
import { Chip, Chips } from '@/components/Chips'
import FilmCard from '@/components/FilmCard'
import { filmPrice } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Бүх кино' }

const PAGE = 24
const SORTS = { '': 'Шинээр нэмэгдсэн', year_desc: 'Он: шинэ нь эхэнд', year_asc: 'Он: хуучин нь эхэнд', price_asc: 'Үнэ: багаас их', price_desc: 'Үнэ: ихээс бага', name: 'Нэрээр' } as const
const ACCESS = { free: 'Үнэгүй', premium: 'Premium' } as const

export default async function BrowsePage({ searchParams }: PageProps<'/browse'>) {
  const sp = await searchParams
  const pick = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const current = { category: pick('category'), genre: pick('genre'), access: pick('access'), q: pick('q').trim(), sort: pick('sort') }

  const supabase = await createClient()
  const [{ data, error }, { data: categories }] = await Promise.all([
    supabase
      .from('films')
      .select('id, slug, title, original_title, poster_url, genre, category_id, release_year, price, episodes(is_free)')
      .eq('is_published', true)
      .order('created_at', { ascending: false }),
    supabase.from('categories').select('id, slug, name').order('sort'),
  ])
  if (error) throw new Error(error.message)
  const films = data ?? []
  const genres = [...new Set(films.map((f) => f.genre).filter(Boolean))] as string[]
  const used = (categories ?? []).filter((c) => films.some((f) => f.category_id === c.id))
  const category = used.find((c) => c.slug === current.category)

  const isPremium = (f: (typeof films)[number]) => f.episodes.some((e) => !e.is_free)
  const price = (f: (typeof films)[number]) => (isPremium(f) ? filmPrice(f) : 0)
  const words = current.q.toLowerCase().split(/\s+/).filter(Boolean)
  const found = films.filter((f) => {
    const premium = isPremium(f)
    const text = `${f.title} ${f.original_title ?? ''} ${f.genre ?? ''}`.toLowerCase()
    return (
      words.every((w) => text.includes(w)) &&
      (!current.category || (category && f.category_id === category.id)) &&
      (!current.genre || f.genre === current.genre) &&
      (!current.access || (current.access === 'premium') === premium)
    )
  })

  // Анхны дараалал: шинээр нэмэгдсэн нь эхэнд
  if (current.sort === 'year_desc') found.sort((a, b) => (b.release_year ?? 0) - (a.release_year ?? 0))
  if (current.sort === 'year_asc') found.sort((a, b) => (a.release_year ?? 9999) - (b.release_year ?? 9999))
  if (current.sort === 'price_asc') found.sort((a, b) => price(a) - price(b))
  if (current.sort === 'price_desc') found.sort((a, b) => price(b) - price(a))
  if (current.sort === 'name') found.sort((a, b) => a.title.localeCompare(b.title, 'mn'))

  const pages = Math.max(1, Math.ceil(found.length / PAGE))
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(pick('page'))) || 1))
  const shown = found.slice((page - 1) * PAGE, page * PAGE)

  const href = (patch: Partial<typeof current> & { page?: string }) => {
    const q = new URLSearchParams(Object.entries({ ...current, ...patch }).filter(([, v]) => v)).toString()
    return q ? `/browse?${q}` : '/browse'
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">{category?.name ?? (current.access === 'free' ? 'Үнэгүй кино' : 'Бүх кино')}</h1>
      {/* key: шүүлтүүр солигдоход талбарууд шинэ утгаа авна */}
      <form key={JSON.stringify(current)} action="/browse" role="search" className="mt-5 grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_16rem_auto]">
        {(['category', 'genre', 'access'] as const).map((k) => current[k] && <input key={k} type="hidden" name={k} value={current[k]} />)}
        <input name="q" type="search" defaultValue={current.q} aria-label="Кино хайх" placeholder="Нэр, төрлөөр хайх" className="field col-span-2 sm:col-span-1" />
        <select name="sort" defaultValue={current.sort} aria-label="Эрэмбэ" className="field">
          {Object.entries(SORTS).map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
        <button className="btn btn-primary">Хайх</button>
      </form>
      <div className="mt-3 space-y-2">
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
      <p role="status" className="mt-5 text-sm text-mist">
        {found.length} кино{pages > 1 && `, ${page}/${pages} хуудас`}
      </p>
      {shown.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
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
      {pages > 1 && (
        <nav aria-label="Хуудаслалт" className="mt-10 flex flex-wrap justify-center gap-2">
          {page > 1 && <Chip href={href({ page: String(page - 1) })} active={false}>Өмнөх</Chip>}
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Chip key={p} href={href({ page: p > 1 ? String(p) : '' })} active={p === page}>{p}</Chip>
          ))}
          {page < pages && <Chip href={href({ page: String(page + 1) })} active={false}>Дараах</Chip>}
        </nav>
      )}
    </main>
  )
}

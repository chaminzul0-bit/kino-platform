import Link from 'next/link'
import FilmCard from '@/components/FilmCard'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Бүх кино' }

export default async function BrowsePage({ searchParams }: PageProps<'/browse'>) {
  const { genre } = await searchParams
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('films')
    .select('id, slug, title, poster_url, genre')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const films = data ?? []
  const genres = [...new Set(films.map((f) => f.genre).filter(Boolean))] as string[]
  const active = typeof genre === 'string' ? genre : null
  const shown = active ? films.filter((f) => f.genre === active) : films

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">Бүх кино</h1>
      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Chip href="/browse" active={!active}>Бүгд</Chip>
        {genres.map((g) => (
          <Chip key={g} href={`/browse?genre=${encodeURIComponent(g)}`} active={active === g}>
            {g}
          </Chip>
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((f) => (
          <FilmCard key={f.id} film={f} />
        ))}
      </div>
    </main>
  )
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${
        active ? 'bg-gold text-night' : 'bg-dusk text-felt/80 hover:text-felt'
      }`}
    >
      {children}
    </Link>
  )
}

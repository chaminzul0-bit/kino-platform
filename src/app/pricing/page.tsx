import { filmPrice } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import Plans, { type SelectedFilm } from './Plans'

export const metadata = { title: 'Premium' }

/** /pricing — бүх багц, /pricing?film=slug — тухайн киног сонгосон байдлаар. */
export default async function PricingPage({ searchParams }: PageProps<'/pricing'>) {
  const { film: slug } = await searchParams
  let film: SelectedFilm | null = null
  if (typeof slug === 'string') {
    const supabase = await createClient()
    const { data } = await supabase
      .from('films')
      .select('id, slug, title, poster_url, price, episodes(is_free)')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()
    if (data?.episodes.some((e) => !e.is_free))
      film = { id: data.id, slug: data.slug, title: data.title, poster_url: data.poster_url, price: filmPrice(data) }
  }
  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-10">
      <Plans film={film} />
    </main>
  )
}

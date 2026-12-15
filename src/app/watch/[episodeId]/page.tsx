import Link from 'next/link'
import { notFound } from 'next/navigation'
import Player from '@/components/Player'
import { createClient } from '@/lib/supabase/server'

export default async function WatchPage({ params }: PageProps<'/watch/[episodeId]'>) {
  const { episodeId } = await params
  const supabase = await createClient()

  const { data: ep } = await supabase
    .from('episodes')
    .select('id, number, title, subtitle_url, film_id, films(slug, title, price)')
    .eq('id', episodeId)
    .single()
  if (!ep) notFound()
  const film = ep.films as unknown as { slug: string; title: string; price: number | null }

  const { data: siblings } = await supabase
    .from('episodes')
    .select('id, number')
    .eq('film_id', ep.film_id)
    .order('number')
  const next = siblings?.find((s) => s.number > ep.number)

  let startAt = 0
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (user) {
    const { data: p } = await supabase
      .from('watch_progress')
      .select('seconds')
      .eq('user_id', user.id)
      .eq('episode_id', episodeId)
      .maybeSingle()
    startAt = p?.seconds ?? 0
  }

  return (
    <main>
      <div className="mx-auto max-w-6xl sm:px-8 sm:pt-6">
        <div className="overflow-hidden sm:rounded-2xl">
          <Player episodeId={ep.id} startAt={startAt} subtitleUrl={ep.subtitle_url} film={film} nextId={next?.id} />
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 py-5 sm:px-8">
        <div>
          <Link href={`/film/${film.slug}`} className="text-sm text-gold hover:underline">
            {film.title}
          </Link>
          <h1 className="font-display text-xl font-bold sm:text-2xl">
            {ep.number}. {ep.title || `${ep.number}-р анги`}
          </h1>
        </div>
        {next && (
          <Link href={`/watch/${next.id}`} className="btn btn-ghost">
            Дараагийн анги
          </Link>
        )}
      </div>
    </main>
  )
}

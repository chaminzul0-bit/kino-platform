import Link from 'next/link'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import FilmCard from '@/components/FilmCard'
import { recheckPending } from '@/lib/payments'
import { createClient, getSession } from '@/lib/supabase/server'

export const metadata = { title: 'Миний сан' }

const CARD = 'id, slug, title, poster_url, genre, episodes(is_free)'
type Card = {
  id: string
  slug: string
  title: string
  poster_url: string | null
  genre: string | null
  episodes: { is_free: boolean }[]
}

async function clearHistory() {
  'use server'
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (user) await supabase.from('watch_progress').delete().eq('user_id', user.id)
  revalidatePath('/library')
}

export default async function LibraryPage() {
  const { supabase, user } = await getSession()
  if (!user) redirect('/login?next=/library')
  await recheckPending(user.id).catch(() => {})

  const [history, favorites, owned] = await Promise.all([
    supabase
      .from('watch_progress')
      .select(`episode_id, seconds, episodes(number, duration_seconds, films(id, slug, title, poster_url, genre))`)
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(60),
    supabase.from('favorites').select(`films(${CARD})`).eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('user_movie_access').select(`films(${CARD})`).eq('user_id', user.id).order('granted_at', { ascending: false }),
  ])
  const failed = history.error ?? favorites.error ?? owned.error
  if (failed) throw new Error(failed.message)

  const films = (rows: unknown) => (rows as { films: Card | null }[]).flatMap((r) => (r.films ? [r.films] : []))
  const watched = (
    history.data as unknown as {
      episode_id: string
      seconds: number
      episodes: { number: number; duration_seconds: number | null; films: Omit<Card, 'episodes'> | null } | null
    }[]
  ).flatMap((h) => (h.episodes?.films ? [{ ...h, ep: h.episodes, film: h.episodes.films }] : []))

  return (
    <main className="mx-auto max-w-7xl space-y-12 px-4 pt-6 sm:px-10">
      <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">Миний сан</h1>

      <Section title="Худалдаж авсан" empty="Худалдаж авсан кино алга.">
        {films(owned.data).map((f) => (
          <FilmCard key={f.id} film={f} />
        ))}
      </Section>

      <Section title="Дуртай кино" empty="Киноны хуудсан дээрх зүрхэн товчоор дуртай киногоо нэмээрэй.">
        {films(favorites.data).map((f) => (
          <FilmCard key={f.id} film={f} />
        ))}
      </Section>

      <Section
        title="Үзсэн түүх"
        empty="Үзсэн кино алга."
        action={
          watched.length > 0 && (
            <form action={clearHistory}>
              <button className="min-h-11 text-sm text-mist hover:text-ember">Түүх цэвэрлэх</button>
            </form>
          )
        }
      >
        {watched.map((h) => (
          <FilmCard
            key={h.episode_id}
            film={{ ...h.film, genre: `${h.ep.number}-р анги` }}
            href={`/watch/${h.episode_id}`}
            progress={h.ep.duration_seconds ? (h.seconds / h.ep.duration_seconds) * 100 : 0}
          />
        ))}
      </Section>
    </main>
  )
}

function Section({
  title,
  empty,
  action,
  children,
}: {
  title: string
  empty: string
  action?: React.ReactNode
  children: React.ReactNode[]
}) {
  return (
    <section>
      <div className="mb-4 flex min-h-11 items-center justify-between">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">{children}</div>
      ) : (
        <p className="rounded-2xl border border-dashed border-ridge p-6 text-mist">
          {empty}{' '}
          <Link href="/browse" className="text-gold hover:underline">
            Кино үзэх
          </Link>
        </p>
      )}
    </section>
  )
}

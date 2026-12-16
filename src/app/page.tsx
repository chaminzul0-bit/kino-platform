import Link from 'next/link'
import Backdrop from '@/components/Backdrop'
import FilmCard from '@/components/FilmCard'
import Poster from '@/components/Poster'
import Row from '@/components/Row'
import { createClient } from '@/lib/supabase/server'

const ROW_MAX = 18 // мөр бүрт; үлдсэнийг «Бүгдийг харах»-аас

type FilmRow = {
  id: string
  slug: string
  title: string
  original_title: string | null
  description: string | null
  poster_url: string | null
  backdrop_url: string | null
  genre: string | null
  release_year: number | null
  in_prime: boolean
  is_dubbed: boolean
  episodes: { id: string; number: number; is_free: boolean }[]
}

export default async function Home() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return <SetupNotice />

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('films')
    .select('id, slug, title, original_title, description, poster_url, backdrop_url, genre, release_year, in_prime, is_dubbed, episodes(id, number, is_free)')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const films = (data ?? []) as FilmRow[]

  if (films.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-24 text-center sm:px-10">
        <h1 className="font-display text-3xl font-bold">Кино удахгүй нэмэгдэнэ</h1>
        <p className="mx-auto mt-3 max-w-md text-mist">
          Одоогоор нийтлэгдсэн кино алга. Админ эрхтэй бол Админ хэсгээс эхний киногоо нэмээрэй.
        </p>
      </main>
    )
  }

  // Үзэж байсан кинонууд
  const {
    data: { user },
  } = await supabase.auth.getUser()
  let continuing: { film: FilmRow; episodeId: string; pct: number }[] = []
  if (user) {
    const { data: progress } = await supabase
      .from('watch_progress')
      .select('episode_id, seconds, episodes(film_id, duration_seconds)')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(12)
    const seen = new Set<string>()
    continuing = (progress ?? []).flatMap((p) => {
      const ep = p.episodes as unknown as { film_id: string; duration_seconds: number | null } | null
      const film = films.find((f) => f.id === ep?.film_id)
      if (!film || seen.has(film.id)) return []
      seen.add(film.id)
      const pct = ep?.duration_seconds ? (p.seconds / ep.duration_seconds) * 100 : 0
      return [{ film, episodeId: p.episode_id, pct }]
    })
  }

  const featured = films[0]
  const free = films.filter((f) => f.episodes.length > 0 && f.episodes.every((e) => e.is_free))
  const prime = films.filter((f) => f.in_prime).sort((a, b) => (b.release_year ?? 0) - (a.release_year ?? 0))
  const firstEp = [...featured.episodes].sort((a, b) => a.number - b.number)[0]
  const genres = [...new Set(films.map((f) => f.genre).filter(Boolean))].filter(
    (g) => films.filter((f) => f.genre === g).length >= 2
  ) as string[]

  return (
    <main className="-mt-16 sm:-mt-20">
      {/* Онцлох кино */}
      <section className="relative flex min-h-[78svh] items-end sm:min-h-[86svh]">
        <Backdrop title={featured.title} backdrop={featured.backdrop_url} poster={featured.poster_url} />
        {!featured.backdrop_url && featured.poster_url && (
          <div className="absolute bottom-44 right-[8%] hidden w-64 rotate-2 lg:block xl:w-72">
            <Poster title={featured.title} src={featured.poster_url} size="lg" className="shadow-2xl shadow-black/80" />
          </div>
        )}
        <div className="reel-in relative mx-auto w-full max-w-7xl px-4 pb-36 pt-28 sm:px-10 sm:pb-44">
          <h1 className="max-w-3xl font-display text-[2.6rem] font-black uppercase leading-[0.95] tracking-tight sm:text-7xl">
            {featured.title}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {featured.is_dubbed && <span className="font-semibold text-gold">Монгол дубляж</span>}
            {featured.original_title && <span className="text-felt/75">{featured.original_title}</span>}
            {featured.genre && <span className="text-felt/75">{featured.genre}</span>}
            <span className="text-felt/75">{featured.episodes.length} анги</span>
          </p>
          {featured.description && (
            <p className="mt-4 line-clamp-3 max-w-xl text-felt/85 sm:text-lg">{featured.description}</p>
          )}
          <div className="mt-7 flex items-center gap-3">
            {firstEp && (
              <Link href={`/watch/${firstEp.id}`} className="btn btn-primary min-w-36 uppercase tracking-wide">
                <PlayIcon /> Үзэх
              </Link>
            )}
            <Link href={`/film/${featured.slug}`} className="btn-round" aria-label={`${featured.title} — дэлгэрэнгүй`}>
              <InfoIcon />
            </Link>
            {firstEp?.is_free && <span className="ml-1 text-sm font-medium text-gold">{free.includes(featured) ? 'Үнэгүй' : 'Эхний анги үнэгүй'}</span>}
          </div>
        </div>
      </section>

      {/* Постерын мөрүүд hero дээр давхарлана */}
      <div className="relative z-10 mx-auto -mt-28 max-w-7xl space-y-10 px-4 sm:-mt-32 sm:px-10">
        {continuing.length > 0 && (
          <Row title="Үргэлжлүүлэн үзэх">
            {continuing.map(({ film, episodeId, pct }) => (
              <FilmCard key={film.id} film={film} progress={pct} href={`/watch/${episodeId}`} />
            ))}
          </Row>
        )}

        <Row title="Шинэ кинонууд" href="/browse">
          {films.slice(0, ROW_MAX).map((f) => (
            <FilmCard key={f.id} film={f} />
          ))}
        </Row>

        {prime.length > 0 && (
          <Row title="PRIME" href="/prime">
            {prime.slice(0, ROW_MAX).map((f) => (
              <FilmCard key={f.id} film={f} />
            ))}
          </Row>
        )}

        {free.length > 0 && (
          <Row title="Үнэгүй кино" href="/browse?access=free">
            {free.slice(0, ROW_MAX).map((f) => (
              <FilmCard key={f.id} film={f} />
            ))}
          </Row>
        )}

        {genres.map((g) => (
          <Row key={g} title={g}>
            {films
              .filter((f) => f.genre === g)
              .slice(0, ROW_MAX)
              .map((f) => (
                <FilmCard key={f.id} film={f} />
              ))}
          </Row>
        ))}
      </div>
    </main>
  )
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 1.2v11.6L12.5 7z" fill="currentColor" />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 11v6M12 7.5v.01" strokeLinecap="round" />
    </svg>
  )
}

function SetupNotice() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-20 sm:px-8">
      <h1 className="font-display text-3xl font-bold">Supabase холбогдоогүй байна</h1>
      <p className="mt-4 text-mist">
        <code className="text-gold">.env.local</code> файлд (эсвэл Vercel → Settings → Environment Variables-д){' '}
        <code className="text-gold">NEXT_PUBLIC_SUPABASE_URL</code> болон{' '}
        <code className="text-gold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>-г нэмээд дахин ачаална уу. Дэлгэрэнгүйг
        README.md-ээс харна уу.
      </p>
    </main>
  )
}

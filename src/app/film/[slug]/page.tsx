import Link from 'next/link'
import { notFound } from 'next/navigation'
import Backdrop from '@/components/Backdrop'
import BuyFilm from '@/components/BuyFilm'
import FavoriteButton from '@/components/FavoriteButton'
import FilmCard from '@/components/FilmCard'
import LockIcon from '@/components/LockIcon'
import Poster from '@/components/Poster'
import { createClient, getSession } from '@/lib/supabase/server'
import { filmPrice } from '@/lib/plans'
import { formatDuration, type Episode, type Film } from '@/lib/types'

async function getFilm(slug: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('films')
    .select('*, categories(slug, name), episodes(id, number, title, is_free, duration_seconds)')
    .eq('slug', slug)
    .single()
  return data as (Film & { episodes: Episode[]; categories: { slug: string; name: string } | null }) | null
}

export async function generateMetadata({ params }: PageProps<'/film/[slug]'>) {
  const { slug } = await params
  const film = await getFilm(slug)
  return {
    title: film?.title,
    description: film?.description,
    openGraph: { images: film?.poster_url ? [film.poster_url] : [] },
  }
}

export default async function FilmPage({ params }: PageProps<'/film/[slug]'>) {
  const { slug } = await params
  const film = await getFilm(slug)
  if (!film) notFound()

  const episodes = [...film.episodes].sort((a, b) => a.number - b.number)

  const { supabase, user, profile } = await getSession()
  let owned = false
  let favorite = false
  if (user) {
    const [access, fav] = await Promise.all([
      supabase.from('user_movie_access').select('film_id').eq('user_id', user.id).eq('film_id', film.id).maybeSingle(),
      supabase.from('favorites').select('film_id').eq('user_id', user.id).eq('film_id', film.id).maybeSingle(),
    ])
    owned = !!access.data
    favorite = !!fav.data
  }
  // Ижил төрлийнх эхэнд, дутвал ижил ангиллаас
  const near = [film.genre && `genre.eq."${film.genre.replace(/["\\]/g, '')}"`, film.category_id && `category_id.eq.${film.category_id}`].filter(Boolean).join(',')
  const { data: pool } = near
    ? await supabase.from('films').select('id, slug, title, poster_url, genre, episodes(is_free)').eq('is_published', true).neq('id', film.id).or(near).order('created_at', { ascending: false }).limit(30)
    : { data: null }
  const related = (pool ?? []).sort((a, b) => Number(b.genre === film.genre) - Number(a.genre === film.genre)).slice(0, 6)

  const subscribed = !!profile?.subscribed_until && new Date(profile.subscribed_until) > new Date()
  const premium = episodes.some((e) => !e.is_free)
  const locked = premium && !owned && !subscribed && profile?.role !== 'admin'

  return (
    <main className="-mt-16 sm:-mt-20">
      <section className="relative flex min-h-[62svh] items-end">
        <Backdrop title={film.title} backdrop={film.backdrop_url} poster={film.poster_url} />
        <div className="relative mx-auto grid w-full max-w-7xl items-end gap-6 px-4 pb-10 pt-28 sm:grid-cols-[12rem_1fr] sm:gap-10 sm:px-10">
          <div className="hidden sm:block">
            <Poster title={film.title} src={film.poster_url} size="lg" className="shadow-2xl shadow-black/60" />
          </div>
          <div>
            <h1 className="max-w-3xl font-display text-4xl font-black uppercase leading-[0.95] sm:text-6xl">{film.title}</h1>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {film.is_dubbed && <span className="font-semibold text-gold">Монгол дубляж</span>}
              {premium && (
                <span className="flex items-center gap-1.5 font-semibold text-gold">
                  {locked && <LockIcon className="h-3.5 w-3.5" />}
                  {owned ? 'Худалдаж авсан' : 'Premium'}
                </span>
              )}
              {film.rating && <span className="text-felt/75">★ {film.rating}</span>}
              {film.categories && (
                <Link href={`/browse?category=${film.categories.slug}`} className="text-felt/75 hover:text-felt">
                  {film.categories.name}
                </Link>
              )}
              {film.original_title && <span className="text-felt/75">{film.original_title}</span>}
              {film.genre && <span className="text-felt/75">{film.genre}</span>}
              {film.release_year && <span className="text-felt/75">{film.release_year}</span>}
              {film.country && <span className="text-felt/75">{film.country}</span>}
              {film.language && <span className="text-felt/75">{film.language}</span>}
              <span className="text-felt/75">
                {episodes.length === 1 && episodes[0].duration_seconds
                  ? formatDuration(episodes[0].duration_seconds)
                  : `${episodes.length} анги`}
              </span>
            </p>
            {film.description && <p className="mt-4 max-w-prose text-felt/85">{film.description}</p>}
            {film.description_en && <p lang="en" className="mt-2 max-w-prose text-sm text-mist">{film.description_en}</p>}
            {(film.director || film.cast_names) && (
              <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-felt/75">
                {film.director && <span>Найруулагч: {film.director}</span>}
                {film.cast_names && <span>Жүжигчид: {film.cast_names}</span>}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {episodes[0] && (!locked || episodes[0].is_free) && (
                <Link href={`/watch/${episodes[0].id}`} className="btn btn-primary uppercase tracking-wide">
                  {locked ? 'Үнэгүй ангийг үзэх' : 'Үзэх'}
                </Link>
              )}
              {locked && <BuyFilm filmId={film.id} slug={film.slug} price={filmPrice(film)} />}
              {locked && (
                <Link href={`/pricing?film=${film.slug}`} className="btn btn-ghost">
                  Бүх багц харах
                </Link>
              )}
              {film.trailer_url && (
                <a href={film.trailer_url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                  Трейлер
                </a>
              )}
              <FavoriteButton filmId={film.id} slug={film.slug} initial={favorite} signedIn={!!user} />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-10 [&>section]:max-w-3xl sm:[&>section]:ml-[calc(12rem+2.5rem)]">
      <section className="mt-12">
        <h2 className="mb-3 font-display text-xl font-bold">Ангиуд</h2>
        <ol className="divide-y divide-ridge/60 overflow-hidden rounded-2xl border border-ridge/60">
          {episodes.map((ep) => (
            <li key={ep.id}>
              <Link
                href={`/watch/${ep.id}`}
                className="flex items-center gap-4 bg-dusk/40 px-4 py-4 transition-colors hover:bg-dusk"
              >
                <span className="w-8 font-display text-lg font-bold text-flame">{ep.number}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{ep.title || `${ep.number}-р анги`}</span>
                  {ep.duration_seconds && (
                    <span className="text-xs text-mist">{formatDuration(ep.duration_seconds)}</span>
                  )}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    ep.is_free ? 'bg-gold/15 text-gold' : 'bg-flame/20 text-[#FF8A8E]'
                  }`}
                >
                  {ep.is_free ? 'Үнэгүй' : locked ? 'Premium' : 'Нээлттэй'}
                </span>
              </Link>
            </li>
          ))}
          {episodes.length === 0 && <li className="p-4 text-mist">Анги одоогоор нэмэгдээгүй байна.</li>}
        </ol>
      </section>

      {/* CC BY лицензийн шаардлагаар кредитийг заавал харуулна */}
      <section className="mt-10 rounded-2xl border border-ridge/60 p-5 text-sm text-mist">
        <h2 className="mb-2 font-semibold text-felt">Кредит ба лиценз</h2>
        {film.attribution && <p>{film.attribution}</p>}
        {film.license_type && (
          <p className="mt-1">
            Лиценз:{' '}
            {film.license_url ? (
              <a href={film.license_url} className="text-gold underline underline-offset-2" target="_blank" rel="noreferrer">
                {film.license_type}
              </a>
            ) : (
              film.license_type
            )}
            .{film.is_dubbed && ' Монгол дуу оруулгыг Үзмэр нэмсэн.'}
          </p>
        )}
        {film.source_url && (
          <a href={film.source_url} className="mt-1 inline-block text-gold underline underline-offset-2" target="_blank" rel="noreferrer">
            Эх сурвалж
          </a>
        )}
      </section>
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-10">
          <h2 className="mb-4 font-display text-xl font-bold">Төстэй кино</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
            {related.map((f) => (
              <FilmCard key={f.id} film={f} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

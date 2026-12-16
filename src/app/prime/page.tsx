import Link from 'next/link'
import Backdrop from '@/components/Backdrop'
import { Chip, Chips } from '@/components/Chips'
import FilmCard from '@/components/FilmCard'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'PRIME',
  description: 'Нээлттэй лицензтэй, нийтийн өмчийн сонгомол кинонууд.',
}

const norm = (s: string | null) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const unique = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'mn'))

export default async function PrimePage({ searchParams }: PageProps<'/prime'>) {
  const sp = await searchParams
  const pick = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string).trim() : '')
  const current = { q: pick('q'), genre: pick('genre'), decade: pick('decade'), country: pick('country'), director: pick('director'), sort: pick('sort') }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('films')
    .select('id, slug, title, original_title, description, poster_url, backdrop_url, genre, release_year, country, director, episodes(id, is_free)')
    .eq('is_published', true)
    .eq('in_prime', true)
    .order('release_year', { ascending: current.sort === 'old' })
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const films = data ?? []
  const decadeOf = (y: number | null) => (y ? String(Math.floor(y / 10) * 10) : null)

  const words = norm(current.q).split(/\s+/).filter(Boolean)
  const shown = films.filter((f) => {
    const text = norm([f.title, f.original_title, f.director, f.genre, f.release_year].join(' '))
    return (
      words.every((w) => text.includes(w)) &&
      (!current.genre || f.genre === current.genre) &&
      (!current.decade || decadeOf(f.release_year) === current.decade) &&
      (!current.country || f.country === current.country) &&
      (!current.director || f.director === current.director)
    )
  })

  const filtered = Object.entries(current).some(([k, v]) => k !== 'sort' && v)
  const featured = filtered ? null : films.reduce<(typeof films)[number] | null>((a, f) => ((f.release_year ?? 0) > (a?.release_year ?? 0) ? f : a), null)
  const href = (patch: Partial<typeof current>) => {
    const q = new URLSearchParams(Object.entries({ ...current, ...patch }).filter(([, v]) => v)).toString()
    return q ? `/prime?${q}` : '/prime'
  }
  const selects: [keyof typeof current, string, [string, string][]][] = [
    ['decade', 'Бүх он', unique(films.map((f) => decadeOf(f.release_year))).map((d) => [d, `${d}–${+d + 9}`])],
    ['country', 'Бүх улс', unique(films.map((f) => f.country)).map((c) => [c, c])],
    ['director', 'Бүх найруулагч', unique(films.map((f) => f.director)).map((d) => [d, d])],
  ]

  return (
    <main className={featured ? '-mt-16 sm:-mt-20' : ''}>
      {featured && (
        <section className="relative flex min-h-[58svh] items-end">
          <Backdrop title={featured.title} backdrop={featured.backdrop_url} poster={featured.poster_url} />
          <div className="reel-in relative mx-auto w-full max-w-7xl px-4 pb-10 pt-28 sm:px-10">
            <p className="font-display text-sm font-bold uppercase tracking-widest text-gold">PRIME</p>
            <h2 className="mt-2 max-w-3xl font-display text-4xl font-black uppercase leading-[0.95] sm:text-6xl">{featured.title}</h2>
            {featured.description && <p className="mt-4 line-clamp-3 max-w-xl text-felt/85">{featured.description}</p>}
            <div className="mt-6 flex gap-3">
              {featured.episodes[0] && (
                <Link href={`/watch/${featured.episodes[0].id}`} className="btn btn-primary uppercase tracking-wide">
                  Үзэх
                </Link>
              )}
              <Link href={`/film/${featured.slug}`} className="btn btn-ghost">
                Дэлгэрэнгүй
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
        <h1 className="font-display text-3xl font-black uppercase sm:text-4xl">PRIME кино</h1>
        <p className="mt-2 text-sm text-mist">Нээлттэй лицензтэй болон нийтийн өмчийн {films.length} кино. Бүгд үнэгүй.</p>

        {/* key: «Цэвэрлэх» дарахад талбарууд анхны утгадаа буцна */}
        <form key={JSON.stringify(current)} action="/prime" role="search" className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr_1.2fr_auto]">
          {current.genre && <input type="hidden" name="genre" value={current.genre} />}
          <input name="q" type="search" defaultValue={current.q} aria-label="PRIME дотроос хайх" placeholder="Нэр, найруулагчаар хайх" className="field col-span-2 lg:col-span-1" />
          {selects.map(([name, all, options]) => (
            <select key={name} name={name} defaultValue={current[name]} aria-label={all} className="field">
              <option value="">{all}</option>
              {options.map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          ))}
          <select name="sort" defaultValue={current.sort} aria-label="Эрэмбэ" className="field">
            <option value="">Шинэ нь эхэнд</option>
            <option value="old">Хуучин нь эхэнд</option>
          </select>
          <button className="btn btn-primary col-span-2 lg:col-span-1">Хайх</button>
        </form>
        <div className="mt-3">
          <Chips label="Төрөл">
            <Chip href={href({ genre: '' })} active={!current.genre}>Бүгд</Chip>
            {unique(films.map((f) => f.genre)).map((g) => (
              <Chip key={g} href={href({ genre: g })} active={current.genre === g}>{g}</Chip>
            ))}
          </Chips>
        </div>

        {filtered && <p role="status" className="mt-6 text-sm text-mist">{shown.length} кино олдлоо</p>}
        {shown.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
            {shown.map((f) => (
              <FilmCard key={f.id} film={{ ...f, genre: [f.genre, f.release_year].filter(Boolean).join(' · ') }} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-ridge p-10 text-center">
            <p className="text-mist">{films.length ? 'Энэ хайлтад тохирох кино алга.' : 'PRIME кино удахгүй нэмэгдэнэ.'}</p>
            {films.length > 0 && <Link href="/prime" className="btn btn-ghost mt-4">Цэвэрлэх</Link>}
          </div>
        )}
      </div>
    </main>
  )
}

import Link from 'next/link'
import LockIcon from './LockIcon'
import Poster from './Poster'

type Film = {
  slug: string
  title: string
  poster_url: string | null
  genre: string | null
  episodes?: { is_free: boolean }[]
}

export default function FilmCard({
  film,
  progress,
  href,
}: {
  film: Film
  progress?: number
  href?: string
}) {
  const premium = film.episodes?.some((e) => !e.is_free)
  return (
    <Link href={href ?? `/film/${film.slug}`} className="group block outline-none">
      <div className="relative overflow-hidden rounded-md shadow-lg shadow-black/40 ring-1 ring-felt/10 transition duration-300 ease-out group-hover:-translate-y-1.5 group-hover:shadow-2xl group-hover:shadow-black/70 group-hover:ring-2 group-hover:ring-felt/80 group-focus-visible:ring-2 group-focus-visible:ring-gold">
        <div className="transition duration-500 ease-out group-hover:scale-105">
          <Poster title={film.title} src={film.poster_url} />
        </div>
        {premium && (
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded bg-gold px-1.5 py-0.5 text-[10px] font-bold text-night">
            <LockIcon className="h-2.5 w-2.5" />
            PREMIUM
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center bg-black/45 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-felt text-night">
            <svg width="16" height="16" viewBox="0 0 14 14">
              <path d="M2.5 1.2v11.6L13 7z" fill="currentColor" />
            </svg>
          </span>
        </span>
        {progress !== undefined && (
          <div className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-night/70">
            <div className="h-full bg-flame" style={{ width: `${Math.max(4, Math.min(100, progress))}%` }} />
          </div>
        )}
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-semibold">{film.title}</p>
      {film.genre && <p className="line-clamp-1 text-xs text-mist">{film.genre}</p>}
    </Link>
  )
}

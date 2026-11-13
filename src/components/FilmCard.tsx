import Link from 'next/link'
import Poster from './Poster'

type Film = { slug: string; title: string; poster_url: string | null; genre: string | null }

export default function FilmCard({
  film,
  progress,
  href,
}: {
  film: Film
  progress?: number
  href?: string
}) {
  return (
    <Link href={href ?? `/film/${film.slug}`} className="group block outline-none">
      <div className="relative rounded-md ring-2 ring-transparent transition duration-200 group-hover:-translate-y-1 group-hover:ring-felt group-focus-visible:ring-gold">
        <Poster title={film.title} src={film.poster_url} />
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

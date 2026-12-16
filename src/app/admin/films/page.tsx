import Link from 'next/link'
import Poster from '@/components/Poster'
import { formatMNT } from '@/lib/plans'
import { requireAdmin } from '../guard'
import { setAccess, setPublished } from '../actions'

export default async function FilmsPage({ searchParams }: PageProps<'/admin/films'>) {
  const { supabase } = await requireAdmin()
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''

  let query = supabase
    .from('films')
    .select('id, slug, title, poster_url, genre, price, release_year, is_published, in_prime, in_premium, categories(name), episodes(is_free)')
    .order('created_at', { ascending: false })
  if (q) query = query.ilike('title', `%${q.replace(/[%_\\]/g, '\\$&')}%`)
  const { data, error } = await query
  if (error) throw new Error(error.message)

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Кино удирдах</h1>
        <Link href="/admin/films/new" className="btn btn-primary">+ Кино нэмэх</Link>
      </div>
      <form className="mt-5 flex max-w-md gap-2">
        <input name="q" type="search" defaultValue={q} aria-label="Нэрээр хайх" placeholder="Нэрээр хайх" className="field" />
        <button className="btn btn-ghost">Хайх</button>
      </form>
      {typeof sp.error === 'string' && (
        <p role="alert" className="mt-4 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{sp.error}</p>
      )}

      {data.length > 0 ? (
        <ul className="mt-6 divide-y divide-ridge/60 rounded-2xl border border-ridge/60 bg-dusk/40">
          {data.map((f) => {
            const premium = f.episodes.some((e) => !e.is_free)
            const meta = [(f.categories as unknown as { name: string } | null)?.name, f.genre, f.release_year].filter(Boolean)
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 sm:p-4">
                <div className="w-12 shrink-0 overflow-hidden rounded">
                  <Poster title={f.title} src={f.poster_url} />
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <Link href={`/admin/films/${f.id}`} className="font-semibold hover:text-gold">{f.title}</Link>
                  <p className="truncate text-xs text-mist">{meta.join(' · ') || '—'}</p>
                  <p className="mt-1 flex flex-wrap gap-2 text-xs">
                    <span className={f.is_published ? 'text-gold' : 'text-mist'}>{f.is_published ? 'Нийтлэгдсэн' : 'Ноорог'}</span>
                    {(f.in_premium || f.in_prime) && <span className="text-felt/75">{f.in_premium ? 'PREMIUM сан' : 'PRIME сан'}</span>}
                    <span className={f.episodes.length ? 'text-felt/75' : 'text-ember'}>
                      {f.episodes.length === 0 ? 'Видеогүй' : premium ? `Premium${f.price ? ` · ${formatMNT(f.price)}` : ''}` : 'Free'}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 text-sm">
                  <form action={setPublished}>
                    <input type="hidden" name="film_id" value={f.id} />
                    <input type="hidden" name="from" value="list" />
                    <input type="hidden" name="publish" value={f.is_published ? '0' : '1'} />
                    <button className="min-h-11 text-mist hover:text-felt">{f.is_published ? 'Нуух' : 'Нийтлэх'}</button>
                  </form>
                  {f.episodes.length > 0 && (
                    <form action={setAccess}>
                      <input type="hidden" name="film_id" value={f.id} />
                      <input type="hidden" name="from" value="list" />
                      <input type="hidden" name="free" value={premium ? '1' : '0'} />
                      <button className="min-h-11 text-mist hover:text-felt">{premium ? 'Free болгох' : 'Premium болгох'}</button>
                    </form>
                  )}
                  <Link href={`/admin/films/${f.id}`} className="flex min-h-11 items-center text-gold hover:underline">Засах</Link>
                  <Link href={`/admin/films/${f.id}#delete`} className="flex min-h-11 items-center text-mist hover:text-ember">Устгах</Link>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-ridge p-10 text-center">
          <p className="text-mist">{q ? `«${q}» нэртэй кино олдсонгүй.` : 'Кино алга. Эхний киногоо нэмнэ үү.'}</p>
          <Link href={q ? '/admin/films' : '/admin/films/new'} className="btn btn-ghost mt-4">
            {q ? 'Бүх киног харах' : '+ Кино нэмэх'}
          </Link>
        </div>
      )}
    </main>
  )
}

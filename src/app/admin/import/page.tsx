import Link from 'next/link'
import { requireAdmin } from '../guard'
import ImportRunner from './ImportRunner'

const STATUS: Record<string, string> = {
  found: 'Лиценз шалгаагүй', verified: 'Хүлээгдэж буй', uploading: 'Зөөж байна', uploaded: 'Storage-д орсон', published: 'Нийтлэгдсэн', failed: 'Амжилтгүй',
}
const mb = (n: number | null) => `${((n ?? 0) / 1e6).toFixed(1)} MB`
const when = (s: string) => new Date(s).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar', dateStyle: 'short', timeStyle: 'short' })

export default async function ImportPage() {
  const { supabase } = await requireAdmin()
  const [{ data, error }, { data: events }, { count: inPrime }, { count: tested }] = await Promise.all([
    supabase.from('import_items').select('id, slug, title, source_url, license_type, license_url, status, bytes_done, bytes_total, attempts, error, verified_at, downloaded_at, uploaded_at, film_id, films(is_published)').order('sort'),
    supabase.from('import_events').select('id, event, detail, created_at, import_items(title)').order('created_at', { ascending: false }).limit(30),
    supabase.from('films').select('id', { count: 'exact', head: true }).eq('in_prime', true).eq('is_published', true),
    supabase.from('episodes').select('id, films!inner(in_prime)', { count: 'exact', head: true }).eq('films.in_prime', true).not('playback_tested_at', 'is', null),
  ])
  if (error) throw new Error(error.message)

  const items = data ?? []
  const n = (f: (i: (typeof items)[number]) => unknown) => items.filter(f).length
  const cards: [string, number][] = [
    ['Олсон', items.length],
    ['Лиценз шалгасан', n((i) => i.verified_at)],
    ['Татсан', n((i) => i.downloaded_at)],
    ['Storage-д орсон', n((i) => i.uploaded_at)],
    ['Database-д', n((i) => i.film_id)],
    ['PRIME-д нийтэлсэн', inPrime ?? 0],
    ['Тоглуулж шалгасан', tested ?? 0],
    ['Амжилтгүй', n((i) => i.status === 'failed')],
  ]
  const size = items.reduce((a, i) => a + (i.uploaded_at ? Number(i.bytes_total ?? 0) : 0), 0)
  // Алдаатай нь сүүлд: нэг кино дахин дахин унахад бусдыг нь саатуулахгүй
  const waiting = [
    ...items.filter((i) => ['verified', 'uploading', 'uploaded'].includes(i.status)),
    ...items.filter((i) => i.status === 'failed'),
  ]

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">PRIME импорт</h1>
      <p className="mt-2 text-sm text-mist">Лиценз нь шалгагдсан киног эх сурвалжаас Supabase Storage руу зөөж нийтэлнэ. Нийт {mb(size)}.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-ridge/60 bg-dusk/60 p-4">
            <span className="block text-sm text-mist">{label}</span>
            <span className="mt-1 block font-display text-2xl font-bold">{value}</span>
          </div>
        ))}
      </div>

      <ImportRunner items={waiting.map(({ id, title }) => ({ id, title }))} />

      <ul className="mt-6 divide-y divide-ridge/60 rounded-2xl border border-ridge/60 bg-dusk/40">
        {items.map((i) => {
          const pct = i.status === 'published' ? 100 : i.bytes_total ? Math.round((i.bytes_done / i.bytes_total) * 100) : 0
          return (
            <li key={i.id} className="p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                {i.film_id ? <Link href={`/admin/films/${i.film_id}`} className="font-semibold hover:text-gold">{i.title}</Link> : <span className="font-semibold">{i.title}</span>}
                <span className={i.status === 'failed' ? 'text-ember' : i.status === 'published' ? 'text-gold' : 'text-mist'}>
                  {i.status === 'published' && !(i.films as unknown as { is_published: boolean } | null)?.is_published ? 'Импортлосон, нуусан' : STATUS[i.status]}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-ridge">
                <div className="h-full bg-flame" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mist">
                <span>{mb(i.bytes_done)}{i.bytes_total ? ` / ${mb(i.bytes_total)}` : ''}</span>
                <span>{i.attempts} оролдлого</span>
                <a href={i.license_url} target="_blank" rel="noreferrer" className="underline">{i.license_type}</a>
                <a href={i.source_url} target="_blank" rel="noreferrer" className="underline">Эх сурвалж</a>
              </p>
              {i.error && <p className="mt-1 text-xs text-ember">{i.error}</p>}
            </li>
          )
        })}
        {items.length === 0 && <li className="p-6 text-center text-mist">Импортын жагсаалт хоосон байна.</li>}
      </ul>

      <h2 className="mb-3 mt-10 font-display text-lg font-bold">Импортын түүх</h2>
      <ul className="space-y-2 text-sm">
        {(events ?? []).map((e) => (
          <li key={e.id} className="flex flex-wrap gap-x-3">
            <span className="text-mist">{when(e.created_at)}</span>
            <span>{(e.import_items as unknown as { title: string } | null)?.title}</span>
            <span className={e.event === 'failed' ? 'text-ember' : 'text-gold'}>{STATUS[e.event] ?? e.event}</span>
            <span className="text-mist">{e.detail}</span>
          </li>
        ))}
        {!events?.length && <li className="text-mist">Түүх алга.</li>}
      </ul>
    </main>
  )
}

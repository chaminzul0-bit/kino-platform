import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Кредит ба лиценз' }

export default async function Credits() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null
  const supabase = await createClient()
  const { data: films } = await supabase
    .from('films')
    .select('slug, title, original_title, license_type, license_url, attribution, source_url, external_source')
    .eq('is_published', true)
    .order('title')

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
      <h1 className="font-display text-3xl font-bold">Кредит ба лиценз</h1>
      <p className="mt-3 text-mist">
        Үзмэр дээрх кино бүр зохиогчийн зөвшөөрөл эсвэл нээлттэй лицензтэй.
      </p>
      {films?.some((f) => f.external_source === 'tmdb') && (
        <p className="mt-3 text-sm text-mist">
          Зарим киноны мэдээлэл, зургийг <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="text-gold underline">TMDB</a>-ээс авсан.
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      )}
      <ul className="mt-8 divide-y divide-ridge/60">
        {(films ?? []).map((f) => (
          <li key={f.slug} className="py-4">
            <Link href={`/film/${f.slug}`} className="font-semibold hover:text-gold">
              {f.title}
            </Link>
            {f.original_title && <span className="text-mist"> ({f.original_title})</span>}
            <p className="mt-1 text-sm text-mist">{f.attribution}</p>
            {f.license_url && (
              <a href={f.license_url} className="text-sm text-gold underline underline-offset-2" target="_blank" rel="noreferrer">
                {f.license_type}
              </a>
            )}
            {f.source_url && (
              <a href={f.source_url} className="ml-4 text-sm text-gold underline underline-offset-2" target="_blank" rel="noreferrer">
                Эх сурвалж
              </a>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}

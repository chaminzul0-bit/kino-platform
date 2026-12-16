import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'

export const revalidate = 3600 // шинэ кино 1 цагийн дотор орно

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.SITE_URL ?? 'http://localhost:3000'
  const pages: MetadataRoute.Sitemap = ['', '/browse', '/prime', '/premium', '/pricing', '/credits'].map((p) => ({ url: `${base}${p}` }))
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return pages

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data } = await supabase.from('films').select('slug, created_at').eq('is_published', true)
  return [
    ...pages,
    ...(data ?? []).map((f) => ({ url: `${base}/film/${f.slug}`, lastModified: f.created_at })),
  ]
}

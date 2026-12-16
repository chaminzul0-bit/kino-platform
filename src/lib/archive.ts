import 'server-only'

export type Verdict = { state: 'open' | 'blocked' | 'unknown'; label: string; reason: string }
export type ArchiveFile = { name: string; format: string; size: number; seconds: number | null; height: number | null }
export type ArchiveHit = { id: string; title: string; year: string; creator: string; verdict: Verdict }
export type ArchiveItem = ArchiveHit & { licenseUrl: string | null; rights: string | null; source: string; files: ArchiveFile[] }

const ID = /^[A-Za-z0-9][\w.-]{0,100}$/
const text = (v: unknown) => (Array.isArray(v) ? v.join(', ') : typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const plain = (v: unknown) => text(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

/** Archive дээр байгаа нь эрх биш: зөвхөн арилжаанд ашиглаж, дахин түгээж болох тодорхой лицензийг «open» гэнэ. */
export function classifyLicense(url: string): Verdict {
  const m = url.match(/^https?:\/\/(?:www\.)?creativecommons\.org\/(licenses|publicdomain|license)\/([a-z-]+)(?:\/(\d\.\d))?/i)
  if (!m) return { state: 'unknown', label: 'Лиценз тодорхойгүй', reason: 'Байршуулагч тодорхой лиценз заагаагүй. Автоматаар импортлохгүй.' }
  const [, kind, raw, version] = m
  const code = raw.toLowerCase()
  if (kind.toLowerCase() === 'publicdomain' || code === 'publicdomain') {
    if (code === 'zero') return { state: 'open', label: 'CC0', reason: 'Байршуулагчийн мэдүүлсэн лиценз. Эх сурвалжаас нь өөрөө нягтална уу.' }
    return { state: 'open', label: 'Public domain', reason: 'Байршуулагч «Public domain» гэж мэдүүлсэн. Энэ нь нотолгоо биш тул өөрөө нягтална уу.' }
  }
  const label = `CC ${code.toUpperCase()}${version ? ` ${version}` : ''}`
  if (/(^|-)(nc|nd)(-|$)/.test(code)) return { state: 'blocked', label, reason: 'Арилжааны хэрэглээ эсвэл өөрчлөхийг (хөрвүүлэхийг) хориглосон лиценз.' }
  if (code === 'by' || code === 'by-sa') return { state: 'open', label, reason: 'Байршуулагчийн мэдүүлсэн лиценз. Эрх эзэмшигч мөн эсэхийг нягтална уу.' }
  return { state: 'unknown', label, reason: 'Танихгүй лиценз. Автоматаар импортлохгүй.' }
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { Accept: 'application/json' } }).catch(() => null)
  if (!res?.ok) throw new Error('Internet Archive хариу өгсөнгүй. Дахин оролдоно уу.')
  return res.json()
}

export async function searchArchive(query: string): Promise<ArchiveHit[]> {
  const words = query.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().toLowerCase()
  if (!words) return []
  const params = new URLSearchParams({ q: `mediatype:movies AND title:(${words})`, rows: '20', output: 'json' })
  for (const f of ['identifier', 'title', 'year', 'creator', 'licenseurl']) params.append('fl[]', f)
  params.append('sort[]', 'downloads desc')
  const { response } = await get<{ response?: { docs: Record<string, unknown>[] } }>(`https://archive.org/advancedsearch.php?${params}`)
  return (response?.docs ?? []).map((d) => ({
    id: text(d.identifier), title: text(d.title), year: text(d.year), creator: text(d.creator), verdict: classifyLicense(text(d.licenseurl)),
  }))
}

export async function getArchiveItem(id: string): Promise<ArchiveItem> {
  if (!ID.test(id)) throw new Error('Archive ID буруу байна.')
  const data = await get<{ metadata?: Record<string, unknown>; files?: Record<string, string>[]; is_dark?: boolean }>(`https://archive.org/metadata/${id}`)
  if (!data.metadata || data.is_dark) throw new Error('Archive дээр ийм бүтээл алга эсвэл хаагдсан байна.')
  const m = data.metadata
  const restricted = text(m['access-restricted-item']) === 'true'
  const licenseUrl = text(m.licenseurl).replace(/^http:/, 'https:') || null
  return {
    id,
    title: text(m.title),
    year: (text(m.year) || text(m.date)).slice(0, 4),
    creator: plain(m.creator),
    licenseUrl,
    rights: [plain(m.rights), plain(m['possible-copyright-status'])].filter(Boolean).join(' · ').slice(0, 500) || null,
    source: `https://archive.org/details/${id}`,
    verdict: restricted ? { state: 'blocked', label: 'Хандалт хязгаартай', reason: 'Archive энэ бүтээлийг татахыг хязгаарласан.' } : classifyLicense(licenseUrl ?? ''),
    files: (data.files ?? [])
      .filter((f) => /\.(mp4|webm)$/i.test(f.name) && Number(f.size) > 0)
      .map((f) => ({ name: f.name, format: f.format, size: Number(f.size), seconds: seconds(f.length), height: Number(f.height) || null }))
      .sort((a, b) => a.size - b.size),
  }
}

/** Archive хугацааг "5400.12" эсвэл "1:30:00" хэлбэрээр өгдөг. */
const seconds = (v?: string) => (v ? Math.round(v.split(':').reduce((a, p) => a * 60 + Number(p), 0)) || null : null)

export const archiveUrl = (id: string, name: string) => `https://archive.org/download/${id}/${name.split('/').map(encodeURIComponent).join('/')}`

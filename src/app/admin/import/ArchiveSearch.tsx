'use client'
import { useState } from 'react'
import type { ArchiveHit, ArchiveItem, Verdict } from '@/lib/archive'
import { findArchive, loadArchive } from './actions'

const TONE = { open: 'bg-gold/15 text-gold', blocked: 'bg-ember/15 text-ember', unknown: 'bg-ridge text-mist' }
const VerdictTag = ({ verdict }: { verdict: Verdict }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[verdict.state]}`}>{verdict.label}</span>
)
export const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : `${(n / 1e6).toFixed(1)} MB`)
const offline = () => ({ error: 'Холболт тасарлаа. Дахин оролдоно уу.' })

/** Archive хайлт + лиценз, файлын шалгалт. children: сонгосон бүтээлтэй юу хийхийг дуудагч шийднэ. */
export default function ArchiveSearch({ initial = '', children }: { initial?: string; children: (item: ArchiveItem) => React.ReactNode }) {
  const [hits, setHits] = useState<ArchiveHit[] | null>(null)
  const [item, setItem] = useState<ArchiveItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q') as string
    setBusy(true)
    setError('')
    setItem(null)
    const r = await findArchive(q).catch(offline)
    setBusy(false)
    if ('error' in r) return setError(r.error)
    setHits(r.hits)
  }
  async function open(id: string) {
    setBusy(true)
    setError('')
    const r = await loadArchive(id).catch(offline)
    setBusy(false)
    if ('error' in r) return setError(r.error)
    setItem(r.item)
  }

  return (
    <div>
      <form onSubmit={search} role="search" className="grid grid-cols-[1fr_auto] gap-2">
        <input name="q" type="search" required defaultValue={initial} aria-label="Internet Archive-аас хайх" placeholder="Киноны нэр (англиар)" className="field" />
        <button disabled={busy} className="btn btn-primary disabled:opacity-60">Хайх</button>
      </form>
      <p role="status" className="mt-2 min-h-5 text-sm text-mist">{busy ? 'Шалгаж байна…' : hits && !item ? `${hits.length} бүтээл олдлоо` : ''}</p>
      {error && <p role="alert" className="mb-2 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{error}</p>}

      {item ? (
        <div className="mt-2 space-y-4 rounded-2xl border border-ridge/60 bg-night/40 p-4">
          <button type="button" onClick={() => setItem(null)} className="min-h-11 text-sm text-gold hover:underline">← Хайлтын үр дүн</button>
          <div>
            <h3 className="font-display text-lg font-bold">{item.title}</h3>
            <p className="text-sm text-mist">{[item.year, item.creator].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="space-y-1 text-sm">
            <VerdictTag verdict={item.verdict} />
            <p>{item.verdict.reason}</p>
            {item.rights && <p className="text-mist">Эрхийн тэмдэглэл: {item.rights}</p>}
            <p className="flex flex-wrap gap-x-4">
              {item.licenseUrl && <a href={item.licenseUrl} target="_blank" rel="noreferrer" className="text-gold underline">Лиценз</a>}
              <a href={item.source} target="_blank" rel="noreferrer" className="text-gold underline">Эх сурвалж</a>
            </p>
          </div>
          {children(item)}
        </div>
      ) : (
        !!hits?.length && (
          <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60">
            {hits.map((h) => (
              <li key={h.id}>
                <button type="button" disabled={busy} onClick={() => open(h.id)} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left text-sm hover:bg-ridge/40">
                  <span className="min-w-0">
                    <span className="block font-semibold">{h.title}</span>
                    <span className="text-xs text-mist">{[h.year, h.creator].filter(Boolean).join(' · ') || h.id}</span>
                  </span>
                  <VerdictTag verdict={h.verdict} />
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  )
}

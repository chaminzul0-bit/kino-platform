'use client'
import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Option = { value: string; label: string }
type Current = { category: string; genre: string; access: string; q: string; sort: string }
type Props = { current: Current; categories: Option[]; genres: Option[]; sorts: Option[] }

const ACCESS: Option[] = [
  { value: '', label: 'Бүгд' },
  { value: 'free', label: 'Үнэгүй' },
  { value: 'premium', label: 'Premium' },
]

/** Сонголт хийхэд шууд шүүнэ. Төлөв нь URL-д байгаа тул буцах товч, холбоос хуваалцах ажиллана. */
export default function Filters({ current, categories, genres, sorts }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const filtered = Object.entries(current).some(([k, v]) => k !== 'sort' && v)

  const apply = (form: HTMLFormElement) => {
    const entries = [...new FormData(form)].map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v)
    const q = new URLSearchParams(entries).toString()
    start(() => router.push(q ? `/browse?${q}` : '/browse', { scroll: false }))
  }

  const select = (name: 'category' | 'genre' | 'sort', label: string, options: Option[]) => (
    <select
      name={name}
      aria-label={label}
      defaultValue={current[name]}
      onChange={(e) => apply(e.currentTarget.form!)}
      className={`pick ${name !== 'sort' && current[name] ? 'pick-on' : ''} ${name === 'sort' ? 'col-span-2 sm:ml-auto' : ''}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )

  return (
    <form
      action="/browse"
      role="search"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        apply(e.currentTarget)
      }}
      className={`mt-5 transition-opacity ${pending ? 'opacity-60' : ''}`}
    >
      <div className="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-mist" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input name="q" type="search" enterKeyHint="search" defaultValue={current.q} aria-label="Кино хайх" placeholder="Киноны нэр, төрлөөр хайх" className="field search" />
      </div>

      <div className="mt-3 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        <fieldset className="col-span-2 flex rounded-full bg-dusk p-1">
          <legend className="sr-only">Үзэх эрх</legend>
          {ACCESS.map((a) => (
            <label key={a.value} className="relative flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-semibold text-mist transition-colors hover:text-felt has-checked:bg-felt has-checked:text-night has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold">
              <input type="radio" name="access" value={a.value} defaultChecked={current.access === a.value} onChange={(e) => apply(e.currentTarget.form!)} className="absolute inset-0 cursor-pointer opacity-0" />
              {a.label}
            </label>
          ))}
        </fieldset>
        {select('category', 'Ангилал', [{ value: '', label: 'Бүх ангилал' }, ...categories])}
        {select('genre', 'Төрөл', [{ value: '', label: 'Бүх төрөл' }, ...genres])}
        {filtered && (
          <Link href={current.sort ? `/browse?sort=${current.sort}` : '/browse'} scroll={false} className="order-last col-span-2 flex min-h-11 items-center sm:order-none justify-center px-3 text-sm font-semibold text-mist hover:text-felt">
            Цэвэрлэх
          </Link>
        )}
        {select('sort', 'Эрэмбэ', sorts)}
      </div>
    </form>
  )
}

import type { Film } from '@/lib/types'

export const FILM_FIELDS = [
  ['slug', 'URL нэр', 'sintel', true],
  ['title', 'Монгол нэр', 'Синтел', true],
  ['original_title', 'Анхны нэр', 'Sintel', false],
  ['genre', 'Төрөл', 'Уран зөгнөл', false],
  ['poster_url', 'Постерын линк (хоосон бол автоматаар үүснэ)', 'https://…/posters/sintel.webp', false],
  ['backdrop_url', 'Hero-ийн хэвтээ кадр (16:9) линк', 'https://…/posters/sintel-wide.webp', false],
  ['license_type', 'Лиценз', 'CC BY 3.0', false],
  ['license_url', 'Лицензийн хуудасны линк', 'https://creativecommons.org/licenses/by/3.0/', false],
  ['license_proof_url', 'Нотолгооны screenshot-ийн линк', '', false],
  ['attribution', 'Кредит текст', '© Blender Foundation | durian.blender.org', false],
] as const

export function FilmFields({ film }: { film?: Partial<Film> }) {
  return (
    <>
      {FILM_FIELDS.map(([name, label, placeholder, required]) => (
        <label key={name} className="block">
          <span className="mb-1 block text-sm">
            {label}
            {required && <span className="text-gold"> *</span>}
          </span>
          <input
            name={name}
            required={required}
            placeholder={placeholder}
            defaultValue={(film?.[name as keyof Film] as string) ?? ''}
            className="field"
          />
        </label>
      ))}
      <label className="block">
        <span className="mb-1 block text-sm">Тайлбар</span>
        <textarea name="description" rows={4} defaultValue={film?.description ?? ''} className="field" />
      </label>
    </>
  )
}

export function filmFromForm(formData: FormData) {
  const get = (k: string) => (formData.get(k) as string | null)?.trim() || null
  return {
    slug: get('slug'),
    title: get('title'),
    original_title: get('original_title'),
    description: get('description'),
    genre: get('genre'),
    poster_url: get('poster_url'),
    backdrop_url: get('backdrop_url'),
    license_type: get('license_type'),
    license_url: get('license_url'),
    license_proof_url: get('license_proof_url'),
    attribution: get('attribution'),
  }
}

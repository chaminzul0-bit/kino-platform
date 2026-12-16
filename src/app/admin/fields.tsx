import UploadField from './UploadField'
import type { Film } from '@/lib/types'

export const FILM_FIELDS = [
  ['slug', 'URL нэр', 'sintel', true],
  ['title', 'Монгол нэр', 'Синтел', true],
  ['original_title', 'Анхны нэр', 'Sintel', false],
  ['genre', 'Төрөл', 'Уран зөгнөл', false],
  ['trailer_url', 'Trailer URL (https://)', 'https://www.youtube.com/watch?v=…', false],
  ['poster_url', 'Постерын линк (хоосон бол автоматаар үүснэ)', 'https://…/posters/sintel.webp', false],
  ['backdrop_url', 'Hero-ийн хэвтээ кадр (16:9) линк', 'https://…/posters/sintel-wide.webp', false],
  ['license_proof_url', 'Нотолгооны screenshot-ийн линк', '', false],
] as const

export type Category = { id: string; name: string }

export function FilmFields({ film, categories }: { film?: Partial<Film>; categories: Category[] }) {
  return (
    <>
      {FILM_FIELDS.map(([name, label, placeholder, required]) =>
        name === 'poster_url' || name === 'backdrop_url' ? (
          <UploadField
            key={name}
            name={name}
            label={label}
            bucket="posters"
            placeholder={placeholder}
            defaultValue={film?.[name] ?? ''}
          />
        ) : (
        <label key={name} className="block">
          <span className="mb-1 block text-sm">
            {label}
            {required && <span className="text-gold"> *</span>}
          </span>
          <input
            name={name}
            required={required}
            pattern={name === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
            title={name === 'slug' ? 'Жижиг латин үсэг, тоо, зураас (жишээ: big-buck-bunny)' : undefined}
            placeholder={placeholder}
            defaultValue={(film?.[name as keyof Film] as string) ?? ''}
            className="field"
          />
        </label>
        )
      )}
      <label className="block">
        <span className="mb-1 block text-sm">Ангилал</span>
        <select name="category_id" defaultValue={film?.category_id ?? ''} className="field">
          <option value="">Ангилалгүй</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm">Гарсан он</span>
        <input name="release_year" type="number" min={1888} max={2100} defaultValue={film?.release_year ?? ''} className="field" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm">Киног ганцаар нь худалдах үнэ (₮). Хоосон бол 4,999₮.</span>
        <input name="price" type="number" min={1} step={1} defaultValue={film?.price ?? ''} className="field" />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="is_dubbed" defaultChecked={film?.is_dubbed} className="h-5 w-5 accent-[#FFC83D]" />
        Монгол дубляжтай
      </label>
      <label className="block">
        <span className="mb-1 block text-sm">Тайлбар</span>
        <textarea name="description" rows={4} defaultValue={film?.description ?? ''} className="field" />
      </label>
    </>
  )
}

/** Өгөгдлийн сангийн алдааг ойлгомжтой болгоно */
export const dbError = (e: { code?: string; message: string }) =>
  e.code === '23505'
    ? 'Ийм нэр, URL нэр эсвэл дугаар аль хэдийн байна.'
    : e.code === '23503'
      ? 'Энэ киног худалдаж авсан эсвэл захиалсан хэрэглэгч байгаа тул устгах боломжгүй. Нийтлэлээс буулгаж болно.'
      : /trailer_url/.test(e.message)
        ? 'Trailer URL https:// гэж эхлэх ёстой.'
        : /rights_complete/.test(e.message)
          ? 'Баталгаажуулахын тулд эрх эзэмшигч, лиценз, https линк, нутаг дэвсгэр, эхлэх огноо, streaming зөвшөөрөл бүгд байх ёстой. NonCommercial лиценз болохгүй.'
          : /license_dates/.test(e.message)
            ? 'Лицензийн дуусах огноо эхлэх огнооноос хойш байх ёстой.'
            : /territory/.test(e.message)
              ? 'Нутаг дэвсгэрийг WORLDWIDE эсвэл улсын 2 үсэгт кодоор бичнэ (жишээ: MN,KZ).'
              : /paid_video_private/.test(e.message)
                ? 'Төлбөртэй ангийн видео нийтийн линк байж болохгүй. Файлаар эсвэл Cloudflare-ээр байршуулна уу.'
                : /license_required/.test(e.message)
                  ? 'Нийтлэхийн өмнө лиценз, лицензийн линк, кредит текстийг бөглөнө үү.'
                  : e.message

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
    license_proof_url: get('license_proof_url'),
    category_id: get('category_id'),
    trailer_url: get('trailer_url'),
    release_year: Number(get('release_year')) || null,
    price: Number(get('price')) || null,
    is_dubbed: formData.get('is_dubbed') === 'on',
  }
}

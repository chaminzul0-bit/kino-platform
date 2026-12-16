import type { Film } from '@/lib/types'
import { saveRights } from '../../import/actions'

const FIELDS = [
  ['rights_holder', 'Эрх эзэмшигч', 'text', 'Blender Foundation', ''],
  ['license_type', 'Лицензийн төрөл', 'text', 'CC BY 4.0 эсвэл Гэрээ №12', ''],
  ['license_url', 'Лиценз эсвэл гэрээний https линк', 'url', 'https://…', ''],
  ['attribution', 'Кредит текст', 'text', '© Blender Foundation', ''],
  ['license_start_date', 'Эхлэх огноо', 'date', '', ''],
  ['license_expiry_date', 'Дуусах огноо', 'date', '', 'Хугацаагүй бол хоосон үлдээнэ. Дуусмагц кино сайтаас өөрөө алга болно.'],
  ['territory', 'Нутаг дэвсгэр', 'text', 'WORLDWIDE эсвэл MN,KZ', 'Улсын 2 үсэгт код. Бусад улсаас үзэх боломжгүй.'],
] as const

export default function RightsForm({ film }: { film: Film }) {
  return (
    <form action={saveRights} className="rounded-2xl border border-ridge/60 bg-dusk/40 p-4 sm:p-5">
      <input type="hidden" name="film_id" value={film.id} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Сан ба түгээх эрх</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${film.rights_verified ? 'bg-gold/15 text-gold' : 'bg-ember/15 text-ember'}`}>
          {film.rights_verified ? 'Эрх баталгаажсан' : 'Эрх баталгаажаагүй'}
        </span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm">Киноны сан</span>
          <select name="catalog" defaultValue={film.in_premium ? 'premium' : film.in_prime ? 'prime' : ''} className="field">
            <option value="">Ерөнхий</option>
            <option value="prime">PRIME (үнэгүй)</option>
            <option value="premium">PREMIUM (захиалга эсвэл худалдан авалт)</option>
          </select>
        </label>
        {FIELDS.map(([name, label, type, placeholder, hint]) => (
          <label key={name} className="block">
            <span className="mb-1 block text-sm">{label}</span>
            <input name={name} type={type} placeholder={placeholder} defaultValue={film[name] ?? ''} className="field" />
            {hint && <span className="mt-1 block text-xs text-mist">{hint}</span>}
          </label>
        ))}
      </div>
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="streaming_permission" defaultChecked={film.streaming_permission} className="h-5 w-5 shrink-0 accent-[#FFC83D]" />
        Лиценз нь интернэтээр үзүүлэхийг (арилжааны сайтад ч) зөвшөөрсөн
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="rights_verified" defaultChecked={film.rights_verified} className="h-5 w-5 shrink-0 accent-[#FFC83D]" />
        Эрхийн баримтыг эх сурвалжаас нь өөрөө шалгасан, баталгаажуулж байна
      </label>
      <button className="btn btn-primary mt-3">Эрхийг хадгалах</button>
    </form>
  )
}

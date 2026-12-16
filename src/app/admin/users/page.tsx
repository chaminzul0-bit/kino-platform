import { formatMNT } from '@/lib/plans'
import { requireAdmin } from '../guard'

type Row = {
  id: string
  email: string | null
  phone: string | null
  display_name: string | null
  role: 'user' | 'admin'
  subscribed_until: string | null
  created_at: string
  paid_total: number
  films: string[]
}

const date = (s: string) => new Date(s).toLocaleDateString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })

/** Зөвхөн харах. Админ эрхийг Supabase SQL Editor-оос л өгнө. */
export default async function UsersPage({ searchParams }: PageProps<'/admin/users'>) {
  const { supabase } = await requireAdmin()
  const { q: raw } = await searchParams
  const q = typeof raw === 'string' ? raw.trim() : ''
  const { data, error } = await supabase.rpc('admin_users', { p_search: q })
  if (error) throw new Error(error.message)
  const users = data as Row[]
  const now = new Date()

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">Хэрэглэгчид</h1>
      <form className="mt-5 flex max-w-md gap-2">
        <input name="q" type="search" defaultValue={q} aria-label="Хэрэглэгч хайх" placeholder="Имэйл, утас, нэрээр хайх" className="field" />
        <button className="btn btn-ghost">Хайх</button>
      </form>
      {users.length > 0 ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-ridge/60">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="bg-dusk text-mist">
              <tr>
                {['Хэрэглэгч', 'Эрх', 'Premium дуусах', 'Авсан кино', 'Нийт төлсөн', 'Бүртгүүлсэн'].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ridge/60">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{u.display_name || '—'}</span>
                    <span className="block text-xs text-mist">{u.email || u.phone}</span>
                  </td>
                  <td className={`px-4 py-3 ${u.role === 'admin' ? 'text-gold' : 'text-mist'}`}>{u.role === 'admin' ? 'Админ' : 'Хэрэглэгч'}</td>
                  <td className="px-4 py-3">{u.subscribed_until && new Date(u.subscribed_until) > now ? date(u.subscribed_until) : '—'}</td>
                  <td className="max-w-52 px-4 py-3">{u.films.join(', ') || '—'}</td>
                  <td className="px-4 py-3">{formatMNT(u.paid_total)}</td>
                  <td className="px-4 py-3 text-mist">{date(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-ridge p-10 text-center text-mist">
          {q ? 'Тохирох хэрэглэгч олдсонгүй.' : 'Хэрэглэгч алга.'}
        </p>
      )}
    </main>
  )
}

import Link from 'next/link'
import { requireAdmin } from './guard'

export default async function AdminHome() {
  const { supabase } = await requireAdmin()
  const { data: films } = await supabase
    .from('films')
    .select('id, slug, title, genre, is_published, license_type, episodes(count)')
    .order('created_at', { ascending: false })

  return (
    <main>
      <h1 className="font-display text-2xl font-bold">Кинонууд</h1>
      {films && films.length > 0 ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-ridge/60">
          <table className="w-full text-left text-sm">
            <thead className="bg-dusk text-mist">
              <tr>
                <th className="px-4 py-3 font-medium">Нэр</th>
                <th className="px-4 py-3 font-medium">Анги</th>
                <th className="px-4 py-3 font-medium">Лиценз</th>
                <th className="px-4 py-3 font-medium">Төлөв</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ridge/60">
              {films.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{f.title}</span>
                    <span className="block text-xs text-mist">/{f.slug}</span>
                  </td>
                  <td className="px-4 py-3">{(f.episodes as unknown as { count: number }[])[0]?.count ?? 0}</td>
                  <td className="px-4 py-3">{f.license_type ?? <span className="text-ember">Дутуу</span>}</td>
                  <td className="px-4 py-3">
                    {f.is_published ? <span className="text-gold">Нийтлэгдсэн</span> : <span className="text-mist">Ноорог</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/films/${f.id}`} className="text-gold hover:underline">
                      Засах
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-ridge p-10 text-center">
          <p className="text-mist">Кино алга. Эхний киногоо нэмээд ангиудаа оруулна уу.</p>
          <Link href="/admin/films/new" className="btn btn-primary mt-4">
            Кино нэмэх
          </Link>
        </div>
      )}
    </main>
  )
}

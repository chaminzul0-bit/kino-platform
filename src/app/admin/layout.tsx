import Link from 'next/link'
import { requireAdmin } from './guard'

export const metadata = { title: 'Админ' }

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  await requireAdmin()
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <nav aria-label="Админ цэс" className="no-scrollbar mb-8 flex gap-2 overflow-x-auto whitespace-nowrap text-sm">
        <Link href="/admin" className="btn btn-ghost !min-h-10">Кинонууд</Link>
        <Link href="/admin/films/new" className="btn btn-ghost !min-h-10">Кино нэмэх</Link>
        <Link href="/admin/categories" className="btn btn-ghost !min-h-10">Ангилал</Link>
        <Link href="/admin/orders" className="btn btn-ghost !min-h-10">Захиалга</Link>
        <Link href="/admin/stats" className="btn btn-ghost !min-h-10">Статистик</Link>
      </nav>
      {children}
    </div>
  )
}

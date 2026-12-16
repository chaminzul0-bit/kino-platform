import AdminNav from './AdminNav'
import { requireAdmin } from './guard'

export const metadata = { title: 'Админ' }

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  await requireAdmin()
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-10 lg:flex-row lg:gap-10">
      <AdminNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

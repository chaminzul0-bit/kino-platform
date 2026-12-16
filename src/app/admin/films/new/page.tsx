import { requireAdmin } from '../../guard'
import MovieForm from './MovieForm'

export default async function NewFilmPage() {
  const { supabase } = await requireAdmin()
  const { data: categories } = await supabase.from('categories').select('id, name').order('sort')
  return (
    <main>
      <h1 className="mb-6 font-display text-2xl font-bold">Кино нэмэх</h1>
      <MovieForm categories={categories ?? []} />
    </main>
  )
}

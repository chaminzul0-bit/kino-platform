import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { FilmFields, dbError, filmFromForm } from '../../fields'

async function createFilm(formData: FormData) {
  'use server'
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('films')
    .insert({ ...filmFromForm(formData), is_published: false })
    .select('id')
    .single()
  if (error) redirect(`/admin/films/new?error=${encodeURIComponent(dbError(error))}`)
  revalidatePath('/admin')
  redirect(`/admin/films/${data.id}`)
}

export default async function NewFilmPage({ searchParams }: PageProps<'/admin/films/new'>) {
  const { error } = await searchParams
  return (
    <form action={createFilm} className="max-w-xl space-y-4">
      <h1 className="font-display text-2xl font-bold">Кино нэмэх</h1>
      <p className="text-sm text-mist">
        Кино ноорог хэлбэрээр хадгалагдана. Ангиудаа нэмж, лицензийн мэдээллээ бөглөсний дараа нийтэлнэ.
      </p>
      {typeof error === 'string' && (
        <p role="alert" className="rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{error}</p>
      )}
      <FilmFields />
      <button className="btn btn-primary">Кино хадгалах</button>
    </form>
  )
}

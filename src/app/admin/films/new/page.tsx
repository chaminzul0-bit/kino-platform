import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { FilmFields, filmFromForm } from '../../fields'

async function createFilm(formData: FormData) {
  'use server'
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('films')
    .insert({ ...filmFromForm(formData), is_published: false })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  revalidatePath('/admin')
  redirect(`/admin/films/${data.id}`)
}

export default function NewFilmPage() {
  return (
    <form action={createFilm} className="max-w-xl space-y-4">
      <h1 className="font-display text-2xl font-bold">Кино нэмэх</h1>
      <p className="text-sm text-mist">
        Кино ноорог хэлбэрээр хадгалагдана. Ангиудаа нэмж, лицензийн мэдээллээ бөглөсний дараа нийтэлнэ.
      </p>
      <FilmFields />
      <button className="btn btn-primary">Кино хадгалах</button>
    </form>
  )
}

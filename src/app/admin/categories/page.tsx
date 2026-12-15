import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '../guard'
import { dbError } from '../fields'

function finish(error: { code?: string; message: string } | null): never {
  if (error) redirect(`/admin/categories?error=${encodeURIComponent(dbError(error))}`)
  revalidatePath('/browse')
  redirect('/admin/categories')
}

async function saveCategory(formData: FormData) {
  'use server'
  const supabase = await createClient()
  const id = formData.get('id') as string | null
  const values = {
    name: ((formData.get('name') as string) ?? '').trim(),
    slug: ((formData.get('slug') as string) ?? '').trim(),
    sort: Number(formData.get('sort')) || 0,
  }
  const table = supabase.from('categories')
  const { error } = id ? await table.update(values).eq('id', id) : await table.insert(values)
  finish(error)
}

async function deleteCategory(formData: FormData) {
  'use server'
  const supabase = await createClient()
  const { error } = await supabase.from('categories').delete().eq('id', formData.get('id'))
  finish(error)
}

export default async function CategoriesPage({ searchParams }: PageProps<'/admin/categories'>) {
  const { supabase } = await requireAdmin()
  const { error } = await searchParams
  const { data: categories } = await supabase.from('categories').select('id, name, slug, sort, films(count)').order('sort')

  return (
    <main className="max-w-2xl">
      <h1 className="font-display text-2xl font-bold">Ангилал</h1>
      <p className="mt-1 text-sm text-mist">Ангилал устгавал кинонууд устахгүй, зөвхөн ангилалгүй болно.</p>
      {typeof error === 'string' && (
        <p role="alert" className="mt-4 rounded-xl border border-ember/50 bg-ember/10 p-3 text-sm">{error}</p>
      )}
      <ul className="mt-6 space-y-3">
        {(categories ?? []).map((c) => (
          <li key={c.id} className="rounded-2xl border border-ridge/60 p-4">
            <form action={saveCategory} className="grid gap-3 sm:grid-cols-[1fr_1fr_5rem_auto]">
              <input type="hidden" name="id" value={c.id} />
              <Fields name={c.name} slug={c.slug} sort={c.sort} />
              <button className="btn btn-ghost">Хадгалах</button>
            </form>
            <form action={deleteCategory} className="mt-1 flex items-center justify-between text-sm text-mist">
              <input type="hidden" name="id" value={c.id} />
              <span>{(c.films as unknown as { count: number }[])[0]?.count ?? 0} кино</span>
              <button className="min-h-11 hover:text-ember" aria-label={`${c.name} ангиллыг устгах`}>Устгах</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={saveCategory} className="mt-6 grid gap-3 rounded-2xl border border-dashed border-ridge p-4 sm:grid-cols-[1fr_1fr_5rem_auto]">
        <Fields sort={(categories?.length ?? 0) + 1} />
        <button className="btn btn-primary">Нэмэх</button>
      </form>
    </main>
  )
}

function Fields({ name = '', slug = '', sort }: { name?: string; slug?: string; sort: number }) {
  return (
    <>
      <input name="name" aria-label="Нэр" placeholder="Нэр" defaultValue={name} required maxLength={60} className="field" />
      <input
        name="slug"
        aria-label="URL нэр"
        placeholder="url-ner"
        defaultValue={slug}
        required
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        title="Жижиг латин үсэг, тоо, зураас"
        className="field"
      />
      <input name="sort" type="number" aria-label="Дараалал" defaultValue={sort} className="field" />
    </>
  )
}

export default function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-8">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <div className="mt-6 space-y-4 text-felt/90 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
      <p className="mt-10 text-sm text-mist">Энэ бол загвар бичвэр. Нээлтийн өмнө хуульчаар хянуулна уу.</p>
    </main>
  )
}

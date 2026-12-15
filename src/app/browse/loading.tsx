export default function Loading() {
  return (
    <main role="status" aria-label="Ачаалж байна" className="mx-auto max-w-7xl px-4 pt-6 sm:px-10">
      <div className="skeleton h-10 w-56 rounded-lg" />
      <div className="skeleton mt-5 h-11 w-full max-w-md rounded-full" />
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="skeleton aspect-[2/3] rounded-md" />
        ))}
      </div>
    </main>
  )
}

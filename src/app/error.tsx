'use client'
import { useEffect } from 'react'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold">Алдаа гарлаа</h1>
      <p className="mt-3 text-mist">Хуудсыг ачаалж чадсангүй. Түр хүлээгээд дахин оролдоно уу.</p>
      <button onClick={() => retry()} className="btn btn-primary mt-6">
        Дахин оролдох
      </button>
    </main>
  )
}

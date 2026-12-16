'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const BATCH = 5
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000))

/** Нэг удаад нэг кино, 5-аар багцална. Админ эрхийг import-media функц серверт дахин шалгана. */
export default function ImportRunner({ items }: { items: { id: string; title: string }[] }) {
  const router = useRouter()
  const stop = useRef(false)
  const [now, setNow] = useState('')
  const [note, setNote] = useState('')

  async function run() {
    stop.current = false
    setNote('')
    const supabase = createClient()
    let ok = 0
    let failed = 0
    for (const item of items.slice(0, BATCH)) {
      let result: { status?: string; retry_after?: number | null } = {}
      for (let attempt = 0; attempt < 5 && !stop.current; attempt++) {
        setNow(item.title)
        const { data, error } = await supabase.functions.invoke('import-media', { body: { id: item.id } })
        result = error ? { status: 'failed' } : data
        router.refresh()
        if (result.status !== 'partial' && !result.retry_after) break
        await wait(result.retry_after ?? 1)
      }
      if (result.status === 'published') ok++
      else if (result.status === 'failed') failed++
      if (stop.current) break
      await wait(3) // эх сурвалжийг ачаалахгүй
    }
    setNow('')
    setNote(`${ok} нийтлэгдлээ${failed ? `, ${failed} амжилтгүй — дахин дарж оролдоно уу` : ''}.`)
    router.refresh()
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <button onClick={run} disabled={!!now || items.length === 0} className="btn btn-primary disabled:opacity-50">
        {items.length === 0 ? 'Бүгд импортлогдсон' : `Дараагийн ${Math.min(BATCH, items.length)} киног импортлох`}
      </button>
      {now && <button onClick={() => { stop.current = true }} className="btn btn-ghost">Зогсоох</button>}
      <p role="status" className="text-sm text-mist">{now ? `${now}: зөөж байна. Цонхоо бүү хаа.` : note || `${items.length} кино үлдсэн`}</p>
    </div>
  )
}

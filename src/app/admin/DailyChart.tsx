const DAY = 86_400_000
const UB = 8 * 3_600_000 // Улаанбаатар UTC+8
const dayOf = (t: number) => new Date(t + UB).toISOString().slice(0, 10)

/** Мөрүүдийг сүүлийн `days` хоногоор бүлэглэнэ. Бүртгэлгүй өдөр 0 байна. */
export function byDay(rows: { at: string; value: number }[], days: number, now: number) {
  const totals = new Map(Array.from({ length: days }, (_, i) => [dayOf(now - (days - 1 - i) * DAY), 0]))
  for (const r of rows) {
    const d = dayOf(Date.parse(r.at))
    if (totals.has(d)) totals.set(d, totals.get(d)! + r.value)
  }
  return [...totals].map(([date, value]) => ({ date, value }))
}

/** Өдөр тутмын баганан график. Багана дээр хулгана аваачихад эсвэл дарахад утга нь гарна. */
export default function DailyChart({ title, data, format }: { title: string; data: { date: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value))
  const total = data.reduce((a, d) => a + d.value, 0)
  const short = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`
  return (
    <figure className="min-w-0 rounded-2xl border border-ridge/60 bg-dusk/60 p-4 sm:p-5">
      <figcaption>
        <span className="block text-sm text-mist">{title}</span>
        <span className="mt-1 block font-display text-2xl font-bold">{format(total)}</span>
      </figcaption>
      <div className="relative mt-8 flex h-32 items-end border-b border-ridge">
        {max > 0 && <span aria-hidden="true" className="absolute -top-5 left-0 text-xs text-mist">{format(max)}</span>}
        {max === 0 && <p className="absolute inset-0 grid place-items-center text-sm text-mist">Энэ хугацаанд бүртгэл алга</p>}
        {max > 0 &&
          data.map((d, i) => (
            <div key={d.date} tabIndex={d.value ? 0 : undefined} aria-label={d.value ? `${short(d.date)}: ${format(d.value)}` : undefined} role={d.value ? 'img' : undefined} className="group relative flex h-full flex-1 items-end px-px outline-none">
              {d.value > 0 && (
                <div className="w-full rounded-t bg-gold group-hover:bg-felt group-focus:bg-felt" style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
              )}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded bg-ridge px-2 py-1 text-xs text-felt group-hover:block group-focus:block ${i < data.length / 2 ? 'left-0' : 'right-0'}`}
              >
                {short(d.date)} · {format(d.value)}
              </span>
            </div>
          ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-xs text-mist">
        <span>{short(data[0].date)}</span>
        <span>{short(data[data.length - 1].date)}</span>
      </div>
      {total > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-mist hover:text-felt">Хүснэгтээр харах</summary>
          <table className="mt-2 w-full">
            <tbody>
              {data.filter((d) => d.value).reverse().map((d) => (
                <tr key={d.date} className="border-t border-ridge/60">
                  <td className="py-1.5">{d.date}</td>
                  <td className="py-1.5 text-right tabular-nums">{format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  )
}

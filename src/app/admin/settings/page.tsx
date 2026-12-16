import { FILM_PRICE, PLANS, formatMNT } from '@/lib/plans'
import { isCloudflareConfigured } from '@/lib/cloudflare'
import { isTmdbConfigured } from '@/lib/tmdb'
import { requireAdmin } from '../guard'

/** Нууц утгыг хэзээ ч харуулахгүй, зөвхөн тохируулсан эсэхийг. */
export default async function SettingsPage() {
  await requireAdmin()
  const auth = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
    .then((r) => r.json())
    .catch(() => null)
  const provider = (name: string) => Boolean(auth?.external?.[name])

  const server: [string, boolean][] = [
    ['Botxon API түлхүүр', Boolean(process.env.BOTXON_GATEWAY_KEY)],
    ['Botxon webhook secret', Boolean(process.env.BOTXON_WEBHOOK_SECRET)],
    ['Supabase service role (видео, төлбөр)', Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)],
    ['TMDB (киноны мэдээлэл)', isTmdbConfigured()],
    ['Cloudflare Stream (том видео)', isCloudflareConfigured()],
  ]
  const login: [string, boolean][] = [
    ['Имэйл', provider('email')],
    ['Google', provider('google')],
    ['Facebook', provider('facebook')],
    ['Утас (SMS)', provider('phone')],
  ]

  return (
    <main className="max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold">Тохиргоо</h1>
        <p className="mt-1 text-sm text-mist">
          Түлхүүрүүдийг Vercel → Settings → Environment Variables, нэвтрэх аргуудыг Supabase → Authentication хэсэгт солино.
          Энд зөвхөн утга оруулсан эсэх харагдана.
        </p>
      </div>
      <Status title="Сервер" rows={server} />
      <Status title="Нэвтрэх арга" rows={login} />
      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Botxon webhook хаяг</h2>
        <code className="block select-all break-all rounded-xl border border-ridge/60 bg-dusk p-3 text-sm">
          {(process.env.SITE_URL ?? '').replace(/\/$/, '')}/api/qpay/webhook
        </code>
      </section>
      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Захиалгын багц</h2>
        <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60 text-sm">
          <li className="flex justify-between px-4 py-3">
            <span>Нэг кино</span>
            <span className="font-semibold">{formatMNT(FILM_PRICE)}</span>
          </li>
          {Object.values(PLANS).map((p) => (
            <li key={p.label} className="flex justify-between px-4 py-3">
              <span>{p.label} <span className="text-mist">({p.days} хоног)</span></span>
              <span className="font-semibold">{formatMNT(p.amount)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-mist">Багцын үнийг кодын src/lib/plans.ts файлд өөрчилнө.</p>
      </section>
    </main>
  )
}

function Status({ title, rows }: { title: string; rows: [string, boolean][] }) {
  return (
    <section>
      <h2 className="mb-3 font-display text-lg font-bold">{title}</h2>
      <ul className="divide-y divide-ridge/60 rounded-2xl border border-ridge/60 text-sm">
        {rows.map(([label, on]) => (
          <li key={label} className="flex justify-between gap-4 px-4 py-3">
            <span>{label}</span>
            <span className={on ? 'text-gold' : 'text-ember'}>{on ? 'Оруулсан' : 'Тохируулаагүй'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

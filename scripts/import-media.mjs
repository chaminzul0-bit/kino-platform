// PRIME импортыг терминалаас ажиллуулна (админы «PRIME импорт» хуудастай ижил функцийг дуудна).
//   IMPORT_TOKEN=… node scripts/import-media.mjs <id жагсаалттай json>
// Давтаж ажиллуулахад аюулгүй: нийтлэгдсэн киног алгасаж, тасарсан upload-ыг үргэлжлүүлнэ.
//   Токен бүртгэх (Supabase SQL): insert into import_tokens values (encode(sha256('<токен>'), 'hex'), now() + interval '1 day');
import fs from 'node:fs'
try { process.loadEnvFile('.env.local') } catch {}
const endpoint = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/import-media`
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
let failed = 0
for (const { id, slug } of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
  let out
  for (let attempt = 0; attempt < 6; attempt++) {
    out = await fetch(endpoint, {
      method: 'POST',
      headers: { 'x-import-token': process.env.IMPORT_TOKEN ?? '', 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    }).then((r) => r.json(), (e) => ({ status: 'failed', error: String(e), retry_after: 20 }))
    if (out.status !== 'partial' && !out.retry_after) break
    await wait(out.retry_after ?? 1)
  }
  if (out.status !== 'published' && out.status !== 'busy') failed++
  console.log(slug, JSON.stringify(out))
  await wait(4)
}
process.exit(failed ? 1 : 0)

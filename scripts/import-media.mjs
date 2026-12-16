// Нээлттэй лицензтэй киноны файлыг Supabase Storage руу зөөнө. Давтаж ажиллуулахад аюулгүй:
// орсон файлыг алгасч, тасарсан upload-ыг үргэлжлүүлнэ.
//   node scripts/import-media.mjs <жагсаалт.json>   (IMPORT_TOKEN env шаардлагатай)
// Жагсаалт: [{ "source": "https://…", "bucket": "videos", "path": "free/x.webm", "type": "video/webm" }]
import fs from 'node:fs'
try { process.loadEnvFile('.env.local') } catch {}
const list = process.argv[2]
const endpoint = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/import-media`
const stateFile = `${list}.state`
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {}
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
let failed = 0
for (const item of JSON.parse(fs.readFileSync(list, 'utf8'))) {
  const key = `${item.bucket}/${item.path}`
  let out
  for (let attempt = 0; attempt < 8; attempt++) {
    out = await fetch(endpoint, {
      method: 'POST',
      headers: { 'x-import-token': process.env.IMPORT_TOKEN ?? '', 'content-type': 'application/json' },
      body: JSON.stringify({ ...item, upload: state[key] }),
    }).then((r) => r.json(), (e) => ({ error: String(e) }))
    if (out.upload) state[key] = out.upload
    if (out.done) delete state[key]
    fs.writeFileSync(stateFile, JSON.stringify(state))
    if (out.done || /forbidden|size|bad|not allowed/.test(out.error ?? '')) break
    console.log('  дахин оролдож байна', key, JSON.stringify(out))
    if (out.error) await wait(Number(out.retryAfter) || 20)
  }
  if (!out.done) failed++
  console.log(out.done ? 'OK  ' : 'FAIL', key, JSON.stringify(out))
  await wait(5)
}
process.exit(failed ? 1 : 0)

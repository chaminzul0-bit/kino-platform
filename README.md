# Үзмэр — Монгол дубляжтай богино киноны платформ

Next.js 16 (App Router, TypeScript, Tailwind) + Supabase + Vercel. Админ, тайлангийн хэрэгслүүд Python дээр.

```
src/app/            хуудаснууд (нүүр, кино, үзэх, захиалга, профайл, админ, хууль зүй)
src/app/api/        видео линк, QPay invoice, QPay callback
src/components/     Header, Poster, FilmCard, Player
src/lib/            Supabase клиентүүд, QPay, багцын үнэ
src/proxy.ts        нэвтрэлт сэргээх, /profile /admin хамгаалах
supabase/migrations өгөгдлийн сангийн бүтэц + RLS + storage
scripts/            Python: migrate, seed, make_admin, grant_subscription, stats, check_video
```

## 1. Компьютер дээр ажиллуулах (VS Code)

VS Code-оор энэ хавтсыг нээгээд (`File → Open Folder`) Terminal (`Ctrl + ``) дээр:

```powershell
npm install
copy .env.example .env.local     # дараа нь .env.local-ийг бөглөнө (2-р алхам)
npm run dev                      # http://localhost:3000
```

VS Code баруун доод буланд санал болгосон extension-уудыг (ESLint, Prettier, Tailwind, Python) суулгаарай.

Python орчин (нэг удаа):

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r scripts/requirements.txt
```

## 2. Supabase өгөгдлийн сан

1. supabase.com → **New project** → нэр `kino-platform`, region **Singapore** (эсвэл Tokyo/Seoul).
2. **Project Settings → API**-аас URL, anon key, service_role key-г `.env.local`-д хуулна.
3. Хүснэгтүүдийг үүсгэх — аль нэгийг сонгоно:
   - **SQL Editor → New query** → `supabase/migrations/0001_init.sql`, дараа нь `0002_backdrop.sql`-ийг хуулаад **Run**, эсвэл
   - `.env.local`-д `SUPABASE_DB_URL` бөглөөд: `python scripts/migrate.py`
4. Жишээ кино нэмэх: `python scripts/seed.py`
5. **Authentication → URL Configuration**: Site URL = `http://localhost:3000`, Redirect URLs-д `http://localhost:3000/auth/callback` болон `https://<таны-сайт>.vercel.app/auth/callback`.
6. Сайт дээр нэг удаа нэвтэрсний дараа өөрийгөө админ болгоно: `python scripts/make_admin.py таны@имэйл.com`

## 3. GitHub

GitHub дээр **Private** `kino-platform` repo үүсгээд (README нэмэхгүй):

```powershell
git init
git add .
git commit -m "Эхлэл"
git branch -M main
git remote add origin https://github.com/<ТАНЫ-НЭР>/kino-platform.git
git push -u origin main
```

`.env.local` нь `.gitignore`-д орсон тул нууц түлхүүр GitHub-д орохгүй.

## 4. Vercel

1. vercel.com → **Add New → Project** → GitHub-ийн `kino-platform` repo.
2. **Environment Variables**-д `.env.example` дахь утгуудыг нэмнэ (`SUPABASE_DB_URL`-ээс бусад). `SITE_URL`-д Vercel-ийн хаягаа тавина.
3. **Deploy**. Цаашид `git push` хийх бүрт сайт автоматаар шинэчлэгдэнэ.
4. Supabase-ийн Redirect URLs-д Vercel-ийн хаягийг нэмэхээ мартуузай.

## Python скриптүүд

| Скрипт | Юу хийдэг |
| --- | --- |
| `python scripts/migrate.py` | `supabase/migrations/*.sql` (0001, 0002)-ийг өгөгдлийн сан дээр ажиллуулна |
| `python scripts/seed.py` | Blender-ийн CC BY 3 жишээ кино нэмнэ (`--remove` устгана) |
| `python scripts/make_admin.py имэйл` | Админ эрх өгнө (`--revoke` хасна) |
| `python scripts/grant_subscription.py имэйл 30` | Захиалгыг гараар 30 хоног сунгана (QPay бэлэн болтол) |
| `python scripts/stats.py` | Хэрэглэгч, захиалга, орлого, их үзсэн анги (`--csv file.csv`) |
| `python scripts/check_video.py хавтас` | Эдиторын видео стандартад нийцэх эсэх (ffprobe хэрэгтэй) |

## Видео

Жишээ кинонууд нийтийн туршилтын HLS урсгал ашигладаг (дубляжгүй). Жинхэнэ контентыг Cloudflare Stream-д байршуулж, Video ID-г админ хэсгээс ангид оруулна. `video_uid` нь `https://`-ээр эхэлбэл шууд тоглуулна, үгүй бол Cloudflare-аас 1 цагийн нууц линк үүсгэнэ. Төлбөртэй анги үргэлж нэвтрэлт + хүчинтэй захиалга шалгана.

## Дизайн

- Өнгө: дулаан хар `#110A0B` дэвсгэр, улаан `#E4262F` (Үзэх, Нэвтрэх гэх мэт гол үйлдэл), шар `#FFC83D` (Монгол дубляж, үнэгүй анги, идэвхтэй цэс), цөцгий `#FFF3E6` (бичвэр).
- Кино театрын бүтэц: дэлгэц дүүрэн hero, дээр нь давхарласан постерын мөрүүд. Киноны `backdrop_url` (16:9 кадр) бөглөвөл hero-д зураг гарна, үгүй бол улаан-шар гэрлийн туяа үүснэ.
- Фонт: Unbounded (гарчиг), Golos Text (бичвэр) — Ө, Ү үсгийг бүрэн дэмждэг.
- Постергүй кинонд нэрнээс нь өвөрмөц өнгө, хээтэй үсэглэлийн постер автоматаар үүснэ (`src/components/Poster.tsx`).
- Утсанд түрүүлж зориулсан; товч бүр 44px+, гарын фокус харагдана, `prefers-reduced-motion`-ийг хүндэтгэнэ.

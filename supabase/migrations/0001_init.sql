-- ============================================================
-- Үзмэр — өгөгдлийн сангийн бүтэц (Supabase / PostgreSQL)
-- Supabase → SQL Editor → New query → бүгдийг хуулаад Run.
-- Эсвэл: python scripts/migrate.py
-- ============================================================

-- 1. Хэрэглэгчийн профайл
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user','admin')),
  subscribed_until timestamptz,
  created_at timestamptz not null default now()
);

-- 2. Кинонууд (лицензгүй кино нийтлэгдэх боломжгүй)
create table if not exists public.films (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  original_title text,
  description text,
  poster_url text,
  genre text,
  license_type text,
  license_url text,
  license_proof_url text,
  attribution text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  constraint license_required check (
    not is_published
    or (license_type is not null and license_url is not null and attribution is not null)
  )
);

-- 3. Ангиуд
create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  film_id uuid not null references public.films on delete cascade,
  number int not null,
  title text,
  video_uid text not null,          -- Cloudflare/Bunny ID, эсвэл туршилтын https:// линк
  duration_seconds int,
  subtitle_url text,
  is_free boolean not null default false,
  unique (film_id, number)
);
create index if not exists episodes_film_idx on public.episodes (film_id);

-- 4. Үзсэн газар
create table if not exists public.watch_progress (
  user_id uuid references auth.users on delete cascade,
  episode_id uuid references public.episodes on delete cascade,
  seconds int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);

-- 5. Төлбөрүүд
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  plan text not null,
  amount int not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  qpay_invoice_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_user_idx on public.payments (user_id);

-- 6. Шинэ хэрэглэгч бүртгүүлэхэд профайл автоматаар үүсгэх
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 7. Админ мөн эсэхийг шалгах функц
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles       enable row level security;
alter table public.films          enable row level security;
alter table public.episodes       enable row level security;
alter table public.watch_progress enable row level security;
alter table public.payments       enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "read published films" on public.films;
create policy "read published films" on public.films
  for select using (is_published or public.is_admin());
drop policy if exists "admin manages films" on public.films;
create policy "admin manages films" on public.films
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read episodes" on public.episodes;
create policy "read episodes" on public.episodes
  for select using (
    exists (select 1 from public.films f
            where f.id = film_id and (f.is_published or public.is_admin()))
  );
drop policy if exists "admin manages episodes" on public.episodes;
create policy "admin manages episodes" on public.episodes
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "own progress" on public.watch_progress;
create policy "own progress" on public.watch_progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments
  for select using (user_id = auth.uid());

-- ============================================================
-- Storage: постер, хадмал (нийтэд), лицензийн нотолгоо (зөвхөн админ)
-- ============================================================
insert into storage.buckets (id, name, public) values
  ('posters', 'posters', true),
  ('subtitles', 'subtitles', true),
  ('license-proofs', 'license-proofs', false)
on conflict (id) do nothing;

drop policy if exists "admin uploads media" on storage.objects;
create policy "admin uploads media" on storage.objects
  for all to authenticated
  using (bucket_id in ('posters','subtitles','license-proofs') and public.is_admin())
  with check (bucket_id in ('posters','subtitles','license-proofs') and public.is_admin());

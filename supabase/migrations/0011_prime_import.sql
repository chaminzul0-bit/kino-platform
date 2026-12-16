-- PRIME хэсэг ба нээлттэй лицензтэй киноны импорт. Одоо байгаа мөрүүдийг өөрчлөхгүй, зөвхөн нэмнэ.
alter table public.films
  add column if not exists in_prime boolean not null default false,
  add column if not exists description_en text,
  add column if not exists country text,
  add column if not exists director text,
  add column if not exists cast_names text;
create index if not exists films_prime_idx on public.films (created_at desc) where in_prime and is_published;

alter table public.episodes
  add column if not exists file_size bigint,
  add column if not exists mime_type text,
  add column if not exists video_codec text,
  add column if not exists resolution text,
  add column if not exists playback_tested_at timestamptz;   -- зөвхөн браузерт бодитоор тоглуулсны дараа бөглөнө
grant select (file_size, mime_type, video_codec, resolution, playback_tested_at) on public.episodes to anon, authenticated;

-- Импортын дараалал. Бичих эрх зөвхөн service role-д (import-media функц), админ зөвхөн уншина.
create table if not exists public.import_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  video_url text not null unique check (video_url ~ '^https://(upload\.wikimedia\.org|archive\.org)/'),
  poster_url text not null check (poster_url ~ '^https://(upload|thumb)\.wikimedia\.org/'),
  source_url text not null check (source_url ~ '^https://'),
  license_type text not null check (license_type ~ '^(Public domain|CC0|CC BY( |-SA ))'),
  license_url text not null check (license_url ~ '^https://'),
  license_note text,
  film jsonb not null,            -- films хүснэгтийн бусад талбар
  duration_seconds int,
  resolution text,
  sort int not null default 0,
  status text not null default 'verified' check (status in ('found','verified','uploading','uploaded','published','failed')),
  bytes_done bigint not null default 0,
  bytes_total bigint,
  video_codec text,
  mime_type text,
  upload_ref text,                -- тасарсан upload-ыг үргэлжлүүлэх TUS id
  attempts int not null default 0,
  error text,
  film_id uuid references public.films on delete set null,
  verified_at timestamptz,
  downloaded_at timestamptz,
  uploaded_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.import_events (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.import_items on delete cascade,
  event text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists import_events_recent_idx on public.import_events (created_at desc);
create index if not exists import_events_item_idx on public.import_events (item_id);
alter table public.import_items enable row level security;
alter table public.import_events enable row level security;
create policy "admin reads import items" on public.import_items for select to authenticated using (public.is_admin());
create policy "admin reads import events" on public.import_events for select to authenticated using (public.is_admin());
revoke all on public.import_items, public.import_events from anon, authenticated;
grant select on public.import_items, public.import_events to authenticated;
grant all on public.import_items, public.import_events to service_role;

-- Нэг киног зэрэг хоёр удаа импортлохгүй: нэг дуудлага л эзэмшинэ. 3 минут хөдөлгөөнгүй бол суллагдана.
create or replace function public.claim_import(p_id uuid)
returns setof public.import_items language sql security definer set search_path = ''
as $$
  update public.import_items set status = 'uploading', attempts = attempts + 1, error = null, updated_at = now()
  where id = p_id and status not in ('found', 'published')
    and (status <> 'uploading' or updated_at < now() - interval '3 minutes')
  returning *
$$;
create or replace function public.storage_used()
returns bigint language sql stable security definer set search_path = ''
as $$ select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects $$;

-- Терминалаас ажиллуулах түр токен (sha256 л хадгална). Хүснэгтэд API-аас хандах боломжгүй.
create table if not exists public.import_tokens (hash text primary key, expires_at timestamptz not null);
alter table public.import_tokens enable row level security;
revoke all on public.import_tokens from anon, authenticated;
grant select on public.import_tokens to service_role;

revoke execute on function public.claim_import(uuid), public.storage_used() from public, anon, authenticated;
grant execute on function public.claim_import(uuid), public.storage_used() to service_role;

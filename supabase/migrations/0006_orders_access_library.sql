-- Кино худалдан авалт, ангилал, дуртай кино, private видео. Зөвхөн нэмэлт: хуучин код ажилласаар байна.
-- Тайлбар: films хүснэгт нь "movies"-ийн үүргийг гүйцэтгэнэ.

-- 1. Ангилал
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text unique not null check (char_length(name) between 1 and 60),
  sort int not null default 0
);
insert into public.categories (slug, name, sort) values
  ('short', 'Богино кино', 1), ('animation', 'Хүүхэлдэйн кино', 2),
  ('series', 'Цуврал', 3), ('documentary', 'Баримтат кино', 4)
on conflict do nothing;

alter table public.films
  add column if not exists category_id uuid references public.categories on delete set null,
  add column if not exists price int check (price > 0),          -- null = ганцаар нь зарахгүй (захиалгаар үзнэ)
  add column if not exists is_dubbed boolean not null default false;
create index if not exists films_category_idx on public.films (category_id);
create index if not exists films_published_idx on public.films (created_at desc) where is_published;

-- 2. Захиалга: нэг кино ЭСВЭЛ хугацаат багц. Үнэ, хоногийг худалдан авах үеийнхээр хадгална.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  film_id uuid references public.films on delete restrict,
  plan text,
  days int check (days > 0),
  amount int not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  constraint film_or_plan check (
    (film_id is not null and plan is null and days is null)
    or (film_id is null and plan is not null and days is not null)
  )
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_film_idx on public.orders (film_id);

alter table public.payments
  add column if not exists order_id uuid unique references public.orders on delete cascade,
  alter column plan drop not null;

-- 3. Худалдаж авсан киноны эрх. Зөвхөн settle_order_payment() бичнэ.
create table if not exists public.user_movie_access (
  user_id uuid not null references public.profiles on delete cascade,
  film_id uuid not null references public.films on delete restrict,
  order_id uuid not null references public.orders on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, film_id)
);
create index if not exists access_film_idx on public.user_movie_access (film_id);
create index if not exists access_order_idx on public.user_movie_access (order_id);

-- 4. Дуртай кино
create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  film_id uuid not null references public.films on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, film_id)
);
create index if not exists favorites_film_idx on public.favorites (film_id);
create index if not exists progress_episode_idx on public.watch_progress (episode_id);

-- 5. RLS
alter table public.categories        enable row level security;
alter table public.orders            enable row level security;
alter table public.user_movie_access enable row level security;
alter table public.favorites         enable row level security;

create policy "read categories" on public.categories for select using (true);
create policy "admin manages categories" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "own orders" on public.orders
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "own access" on public.user_movie_access
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "own favorites" on public.favorites
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- RLS-ээс гадна эрхийн түвшинд ч хаана: мөнгө, эрхтэй холбоотой хүснэгтэд хэрэглэгч (админ ч) бичиж чадахгүй
revoke all on public.orders, public.user_movie_access, public.favorites, public.categories from anon, authenticated;
revoke insert, update, delete, truncate on public.payments, public.profiles from anon, authenticated;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select on public.orders, public.user_movie_access to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant all on public.categories, public.orders, public.user_movie_access, public.favorites to service_role;

-- 6. Төлбөр баталгаажуулах: payment + order + эрх нэг transaction. Давтан дуудвал false, юу ч өөрчлөхгүй.
create or replace function public.settle_order_payment(p_payment_id uuid, p_amount int, p_paid_at timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  o public.orders;
  oid uuid;
begin
  update public.payments set status = 'paid', paid_at = coalesce(p_paid_at, now())
  where id = p_payment_id and status = 'pending' and amount = p_amount
  returning order_id into oid;
  if oid is null then return false; end if;

  update public.orders set status = 'paid', paid_at = coalesce(p_paid_at, now())
  where id = oid and amount = p_amount
  returning * into o;
  if not found then raise exception 'order does not match payment'; end if;

  if o.film_id is not null then
    insert into public.user_movie_access (user_id, film_id, order_id)
    values (o.user_id, o.film_id, o.id) on conflict do nothing;
  else
    update public.profiles
    set subscribed_until = greatest(coalesce(subscribed_until, now()), now()) + make_interval(days => o.days)
    where id = o.user_id;
  end if;
  return true;
end;
$$;
revoke execute on function public.settle_order_payment(uuid, int, timestamptz) from public, anon, authenticated;
grant execute on function public.settle_order_payment(uuid, int, timestamptz) to service_role;

-- 7. Видео үзэх эрх: үнэгүй | админ | хүчинтэй багц | худалдаж авсан кино
create or replace function public.get_episode_video(p_episode_id uuid)
returns table (access text, video_uid text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  ep record;
  is_adm boolean := public.is_admin();
begin
  select e.video_uid as uid, e.is_free, e.film_id, f.is_published into ep
  from public.episodes e join public.films f on f.id = e.film_id
  where e.id = p_episode_id;

  if not found or not (ep.is_published or is_adm) then
    return query select 'not_found'::text, null::text;
  elsif ep.is_free or is_adm then
    return query select 'ok'::text, ep.uid;
  elsif auth.uid() is null then
    return query select 'login'::text, null::text;
  elsif exists (select 1 from public.profiles p where p.id = auth.uid() and p.subscribed_until > now())
     or exists (select 1 from public.user_movie_access a where a.user_id = auth.uid() and a.film_id = ep.film_id) then
    return query select 'ok'::text, ep.uid;
  else
    return query select 'subscribe'::text, null::text;
  end if;
end;
$$;

-- 8. Private видео: нийтийн URL байхгүй, зөвхөн сервер түр хугацааны signed URL үүсгэнэ
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('videos', 'videos', false, array['video/mp4','video/webm'])
on conflict (id) do nothing;

drop policy if exists "admin uploads media" on storage.objects;
create policy "admin uploads media" on storage.objects
  for all to authenticated
  using (bucket_id in ('posters','subtitles','license-proofs','videos') and public.is_admin())
  with check (bucket_id in ('posters','subtitles','license-proofs','videos') and public.is_admin());

-- 9. Жишээ кинонуудын ангилал ба CC BY 3.0 албан ёсны постер (Wikimedia Commons, © Blender Foundation)
update public.films f set category_id = c.id from public.categories c
where f.category_id is null
  and c.slug = case f.slug when 'sintel' then 'animation' when 'big-buck-bunny' then 'animation' when 'tears-of-steel' then 'short' end;
update public.films f set poster_url = v.url
from (values
  ('sintel', 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Sintel_poster.jpg/500px-Sintel_poster.jpg'),
  ('big-buck-bunny', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Big_buck_bunny_poster_big.jpg/500px-Big_buck_bunny_poster_big.jpg'),
  ('tears-of-steel', 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Tos-poster.png/500px-Tos-poster.png')
) v(slug, url)
where f.slug = v.slug and f.poster_url is null;

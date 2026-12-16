-- Admin Panel: трейлер, гарсан он, dashboard-ийн тоо, хэрэглэгчийн жагсаалт. Зөвхөн нэмэлт.
alter table public.films
  add column if not exists trailer_url text check (trailer_url ~ '^https://'),
  add column if not exists release_year int check (release_year between 1888 and 2100);

-- Админ биш хүнд null буцаана
create or replace function public.admin_stats()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when public.is_admin() then jsonb_build_object(
    'films',       (select count(*) from public.films),
    'published',   (select count(*) from public.films where is_published),
    'premium',     (select count(distinct film_id) from public.episodes where not is_free),
    'free',        (select count(*) from public.films f
                     where exists (select 1 from public.episodes e where e.film_id = f.id)
                       and not exists (select 1 from public.episodes e where e.film_id = f.id and not e.is_free)),
    'users',       (select count(*) from public.profiles),
    'subscribers', (select count(*) from public.profiles where subscribed_until > now()),
    'orders',      (select count(*) from public.orders),
    'orders_paid', (select count(*) from public.orders where status = 'paid'),
    'paid_total',  (select coalesce(sum(amount), 0) from public.payments where status = 'paid'),
    'paid_month',  (select coalesce(sum(amount), 0) from public.payments
                     where status = 'paid'
                       and paid_at >= date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') at time zone 'Asia/Ulaanbaatar')
  ) end
$$;

-- Имэйл auth.users-д байдаг тул зөвхөн админд энэ функцээр харуулна. Админ биш бол хоосон.
create or replace function public.admin_users(p_search text default null)
returns table (id uuid, email text, phone text, display_name text, role text,
               subscribed_until timestamptz, created_at timestamptz, paid_total bigint)
language sql stable security definer set search_path = ''
as $$
  select p.id, u.email::text, u.phone::text, p.display_name, p.role, p.subscribed_until, p.created_at,
         (select coalesce(sum(y.amount), 0) from public.payments y where y.user_id = p.id and y.status = 'paid')
  from public.profiles p join auth.users u on u.id = p.id
  where public.is_admin()
    and (coalesce(p_search, '') = ''
      or strpos(lower(concat_ws(' ', u.email, u.phone, p.display_name)), lower(p_search)) > 0)
  order by p.created_at desc
  limit 200
$$;

revoke execute on function public.admin_stats(), public.admin_users(text) from public, anon;
grant execute on function public.admin_stats(), public.admin_users(text) to authenticated;

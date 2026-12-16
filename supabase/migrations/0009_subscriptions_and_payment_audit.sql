-- Төлбөрийн багцууд: subscriptions хүснэгт, захиалга/төлбөрийн нэмэлт багана, админы тайлан.
-- Нэрийн тохироо: movie_id = film_id, plan_id = plan, botxon_invoice_id/provider_invoice_id = payments.qpay_invoice_id,
-- user_movie_access.id = (user_id, film_id) primary key. Давхар багана үүсгээгүй.

alter table public.orders
  add column if not exists order_type text generated always as (case when film_id is null then 'subscription' else 'movie' end) stored,
  add column if not exists currency text not null default 'MNT' check (currency = 'MNT'),
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

alter table public.payments
  add column if not exists provider text not null default 'botxon' check (provider = 'botxon'),
  add column if not exists verified_at timestamptz;      -- манай сервер Botxon-оос баталгаажуулсан цаг
create index if not exists payments_status_idx on public.payments (status, created_at desc);

-- Худалдаж авсан багц бүрийн бүртгэл. profiles.subscribed_until = хамгийн сүүлийн expires_at (эрх шалгахад ашиглана).
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  order_id uuid not null unique references public.orders on delete cascade,
  plan text not null,
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active','revoked')),  -- дууссан эсэхийг expires_at-аар мэднэ
  created_at timestamptz not null default now(),
  check (expires_at > starts_at)
);
create index if not exists subscriptions_user_idx on public.subscriptions (user_id, expires_at desc);
alter table public.subscriptions enable row level security;
create policy "own subscriptions" on public.subscriptions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

-- payment + order + эрх нэг transaction. Аль хэдийн paid бол false (давхар webhook юу ч өөрчлөхгүй).
-- failed төлбөр ч Botxon дээр төлөгдсөн нь батлагдвал эрх олгоно: хэрэглэгчийн мөнгө алдагдахгүй.
create or replace function public.settle_order_payment(p_payment_id uuid, p_amount int, p_paid_at timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  o public.orders;
  oid uuid;
  until timestamptz;
begin
  update public.payments set status = 'paid', paid_at = coalesce(p_paid_at, now()), verified_at = now()
  where id = p_payment_id and status <> 'paid' and amount = p_amount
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
    -- Дуусаагүй эрхийг дуусах өдрөөс нь, дууссан бол баталгаажсан мөчөөс сунгана
    update public.profiles
    set subscribed_until = greatest(coalesce(subscribed_until, now()), now()) + make_interval(days => o.days)
    where id = o.user_id
    returning subscribed_until into until;
    insert into public.subscriptions (user_id, order_id, plan, starts_at, expires_at)
    values (o.user_id, o.id, o.plan, until - make_interval(days => o.days), until);
  end if;
  return true;
end;
$$;

-- Админ dashboard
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
    'film_sales',  (select count(*) from public.orders where status = 'paid' and film_id is not null),
    'payments',    (select count(*) from public.payments),
    'pay_pending', (select count(*) from public.payments where status = 'pending'),
    'pay_paid',    (select count(*) from public.payments where status = 'paid'),
    'pay_failed',  (select count(*) from public.payments where status = 'failed'),
    'paid_total',  (select coalesce(sum(amount), 0) from public.payments where status = 'paid'),
    'paid_month',  (select coalesce(sum(amount), 0) from public.payments
                     where status = 'paid'
                       and paid_at >= date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') at time zone 'Asia/Ulaanbaatar')
  ) end
$$;

-- Хэрэглэгчийн худалдаж авсан кинонуудыг нэмсэн
drop function if exists public.admin_users(text);
create function public.admin_users(p_search text default null)
returns table (id uuid, email text, phone text, display_name text, role text,
               subscribed_until timestamptz, created_at timestamptz, paid_total bigint, films text[])
language sql stable security definer set search_path = ''
as $$
  select p.id, u.email::text, u.phone::text, p.display_name, p.role, p.subscribed_until, p.created_at,
         (select coalesce(sum(y.amount), 0) from public.payments y where y.user_id = p.id and y.status = 'paid'),
         (select coalesce(array_agg(f.title order by a.granted_at desc), '{}')
            from public.user_movie_access a join public.films f on f.id = a.film_id where a.user_id = p.id)
  from public.profiles p join auth.users u on u.id = p.id
  where public.is_admin()
    and (coalesce(p_search, '') = ''
      or strpos(lower(concat_ws(' ', u.email, u.phone, p.display_name)), lower(p_search)) > 0)
  order by p.created_at desc
  limit 200
$$;
revoke execute on function public.admin_users(text) from public, anon;
grant execute on function public.admin_users(text) to authenticated;

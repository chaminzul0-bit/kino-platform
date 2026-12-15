-- Зөвхөн нэмэлт өөрчлөлт: хуучин код ч ажилласаар байна.

-- 1. Видеоны ID-г эрх шалгаж байж өгнө. access: ok | login | subscribe | not_found
create or replace function public.get_episode_video(p_episode_id uuid)
returns table (access text, video_uid text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  ep record;
  is_adm boolean := public.is_admin();
begin
  select e.video_uid as uid, e.is_free, f.is_published into ep
  from public.episodes e join public.films f on f.id = e.film_id
  where e.id = p_episode_id;

  if not found or not (ep.is_published or is_adm) then
    return query select 'not_found'::text, null::text;
  elsif ep.is_free or is_adm then
    return query select 'ok'::text, ep.uid;
  elsif auth.uid() is null then
    return query select 'login'::text, null::text;
  elsif exists (select 1 from public.profiles p where p.id = auth.uid() and p.subscribed_until > now()) then
    return query select 'ok'::text, ep.uid;
  else
    return query select 'subscribe'::text, null::text;
  end if;
end;
$$;
revoke execute on function public.get_episode_video(uuid) from public;
grant execute on function public.get_episode_video(uuid) to anon, authenticated, service_role;

-- 2. Админ хуудсанд киноны ангиудын видео ID
create or replace function public.admin_episode_videos(p_film_id uuid)
returns table (id uuid, video_uid text)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.video_uid from public.episodes e
  where e.film_id = p_film_id and public.is_admin();
$$;
revoke execute on function public.admin_episode_videos(uuid) from public, anon;
grant execute on function public.admin_episode_videos(uuid) to authenticated, service_role;

-- 3. Төлбөр баталгаажуулах ба захиалга сунгах нь нэг transaction (аль нэг нь дангаараа биелэхгүй).
--    Давхар дуудвал зөвхөн эхнийх нь сунгана. Зөвхөн сервер (service_role) дуудна.
create or replace function public.settle_payment(p_payment_id uuid, p_days int, p_paid_at timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
begin
  update public.payments set status = 'paid', paid_at = coalesce(p_paid_at, now())
  where id = p_payment_id and status = 'pending'
  returning user_id into uid;
  if uid is null then return false; end if;

  update public.profiles
  set subscribed_until = greatest(coalesce(subscribed_until, now()), now()) + make_interval(days => p_days)
  where id = uid;
  if not found then raise exception 'profile not found'; end if;
  return true;
end;
$$;
revoke execute on function public.settle_payment(uuid, int, timestamptz) from public, anon, authenticated;
grant execute on function public.settle_payment(uuid, int, timestamptz) to service_role;

-- 4. Админ төлбөрүүдийг харна (статистик service_role түлхүүргүй ажиллана)
drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments
  for select using (user_id = auth.uid() or public.is_admin());

-- 5. Постерт зөвхөн зураг, 5MB хүртэл
update storage.buckets
set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif']
where id = 'posters';

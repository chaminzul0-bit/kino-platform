-- PREMIUM сан, эрхийн баталгаажуулалт, upload/playback төлөв. Одоо байгаа мөрүүдийг өөрчлөхгүй, зөвхөн нэмнэ.
-- Аль хэдийн байгаа талбарууд: video_path = episodes.video_uid, poster_path = films.poster_url,
-- thumbnail_path = films.backdrop_url, category = films.category_id, access_type/subscription_required = episodes.is_free,
-- playback_status = episodes.playback_tested_at.
alter table public.films
  add column if not exists in_premium boolean not null default false,
  add column if not exists external_source text check (external_source in ('tmdb','archive','manual')),
  add column if not exists external_movie_id text,
  add column if not exists rating numeric(3,1) check (rating between 0 and 10),
  add column if not exists rights_holder text,
  add column if not exists license_start_date date,
  add column if not exists license_expiry_date date,
  add column if not exists territory text check (territory ~ '^(WORLDWIDE|[A-Z]{2}(,[A-Z]{2})*)$'),
  add column if not exists streaming_permission boolean not null default false,
  add column if not exists rights_verified boolean not null default false,
  add column if not exists rights_verified_at timestamptz;

alter table public.films
  add constraint one_catalog check (not (in_prime and in_premium)),
  add constraint license_dates check (license_expiry_date >= license_start_date),
  -- Баримт дутуу, эсвэл арилжааны хэрэглээг хориглосон лицензтэй бол «баталгаажсан» гэж тэмдэглэх боломжгүй
  add constraint rights_complete check (
    not rights_verified or (
      streaming_permission and rights_holder is not null and territory is not null and license_start_date is not null
      and license_type is not null and license_url ~ '^https://'
      and license_type !~* '(^|[^a-z])nc([^a-z]|$)|non-?commercial' and license_url !~* '/licenses/by-nc'
    )
  ),
  add constraint films_external_key unique (external_source, external_movie_id);
create index if not exists films_premium_idx on public.films (created_at desc) where in_premium and is_published;

alter table public.episodes
  add column if not exists upload_status text not null default 'ready' check (upload_status in ('uploading','processing','ready','failed')),
  add column if not exists upload_error text;
grant select (upload_status, upload_error) on public.episodes to authenticated;
-- NOT VALID: хуучин нэг мөрийг хөндөхгүй, шинэ болон өөрчлөгдөх мөрөнд үйлчилнэ
alter table public.episodes
  add constraint paid_video_private check (is_free or video_uid !~* '^https?:') not valid;

create or replace function public.license_active(p_start date, p_end date)
returns boolean language sql stable set search_path = ''
as $$ select coalesce(p_start <= d, true) and coalesce(p_end >= d, true)
      from (select (now() at time zone 'Asia/Ulaanbaatar')::date as d) t $$;

-- Админ ч тойрч чадахгүй дүрэм: эрх баталгаажаагүй, видео нь тоглоогүй импортын кино нийтлэгдэхгүй
create or replace function public.guard_film()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.rights_verified and old.rights_verified
     and new.rights_verified_at is not distinct from old.rights_verified_at
     and (new.license_type, new.license_url, new.rights_holder, new.territory, new.license_start_date, new.license_expiry_date, new.streaming_permission)
         is distinct from
         (old.license_type, old.license_url, old.rights_holder, old.territory, old.license_start_date, old.license_expiry_date, old.streaming_permission) then
    new.rights_verified := false;  -- эрхийн мэдээлэл солигдвол дахин шалгана
  end if;
  if not new.rights_verified then new.rights_verified_at := null; end if;

  if new.in_premium and (tg_op = 'INSERT' or not old.in_premium) then
    update public.episodes set is_free = false where film_id = new.id and is_free;
  end if;

  if new.is_published and (new.in_premium or new.external_source is not null) then
    if not new.rights_verified then
      raise exception 'Түгээх эрх баталгаажаагүй тул нийтлэх боломжгүй. Эхлээд «Түгээх эрх» хэсгийг бөглөж баталгаажуулна уу.';
    end if;
    if tg_op = 'INSERT' or not old.is_published or (new.in_premium and not old.in_premium) then
      if not public.license_active(new.license_start_date, new.license_expiry_date) then
        raise exception 'Лицензийн хугацаа эхлээгүй эсвэл дууссан байна.';
      end if;
      if not exists (select 1 from public.episodes where film_id = new.id)
         or exists (select 1 from public.episodes where film_id = new.id and (upload_status <> 'ready' or playback_tested_at is null)) then
        raise exception 'Видео бэлэн болоогүй эсвэл тоглуулж шалгаагүй байна.';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_film before insert or update on public.films for each row execute function public.guard_film();

create or replace function public.guard_episode()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_free and exists (select 1 from public.films where id = new.film_id and in_premium) then
    raise exception 'PREMIUM сангийн киног үнэгүй болгох боломжгүй. Эхлээд санг нь солино уу.';
  end if;
  if tg_op = 'UPDATE' and new.video_uid is distinct from old.video_uid then new.playback_tested_at := null; end if;
  return new;
end;
$$;
create trigger guard_episode before insert or update on public.episodes for each row execute function public.guard_episode();

-- Импортын түүх: trigger бичдэг тул админ засах, алгасах боломжгүй
alter table public.import_events
  alter column item_id drop not null,
  add column if not exists film_id uuid references public.films on delete set null,
  add column if not exists film_title text,
  add column if not exists actor uuid;
create index if not exists import_events_film_idx on public.import_events (film_id);

create or replace function public.log_film_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  f record;
  ev text;
  info text;
begin
  if tg_table_name = 'films' then
    if tg_op = 'DELETE' then
      f := old; ev := 'deleted';
    else
      f := new;
      if tg_op = 'INSERT' then ev := 'draft'; info := new.external_source;
      elsif new.is_published <> old.is_published then ev := case when new.is_published then 'published' else 'unpublished' end;
      elsif new.rights_verified_at is distinct from old.rights_verified_at then
        ev := case when new.rights_verified then 'rights_verified' else 'rights_revoked' end; info := new.license_type;
      end if;
    end if;
  else
    select * into f from public.films where id = new.film_id;
    if tg_op = 'INSERT' or new.upload_status <> old.upload_status then ev := 'video_' || new.upload_status; info := new.upload_error;
    elsif old.playback_tested_at is null and new.playback_tested_at is not null then ev := 'playback_tested';
    end if;
  end if;
  if ev is not null and (f.external_source is not null or f.in_premium) then
    insert into public.import_events (film_id, film_title, event, detail, actor)
    values (case when tg_op = 'DELETE' then null else f.id end, f.title, ev, info, auth.uid());
  end if;
  return null;
end;
$$;
create trigger log_film_event after insert or update or delete on public.films for each row execute function public.log_film_event();
create trigger log_episode_event after insert or update on public.episodes for each row execute function public.log_film_event();
revoke execute on function public.guard_film(), public.guard_episode(), public.log_film_event() from public, anon, authenticated;

-- Лицензийн хугацаа дууссан кино жагсаалт, хуудас, худалдаанаас өөрөө алга болно
alter policy "read published films" on public.films
  using ((is_published and public.license_active(license_start_date, license_expiry_date)) or public.is_admin());

create or replace function public.get_episode_video(p_episode_id uuid)
returns table (access text, video_uid text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  ep record;
  is_adm boolean := public.is_admin();
begin
  select e.video_uid as uid, e.is_free, e.film_id,
         f.is_published and e.upload_status = 'ready' and public.license_active(f.license_start_date, f.license_expiry_date) as live
  into ep
  from public.episodes e join public.films f on f.id = e.film_id
  where e.id = p_episode_id;

  if not found or not (ep.live or is_adm) then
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

-- Админы Archive → Storage зөөлтөд багтаамж шалгана
create or replace function public.admin_storage_used()
returns bigint language sql stable security definer set search_path = ''
as $$ select case when public.is_admin() then public.storage_used() end $$;
revoke execute on function public.admin_storage_used() from public, anon;
grant execute on function public.admin_storage_used() to authenticated;

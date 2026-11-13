-- Hero-д зориулсан хэвтээ (16:9) кадр зураг
alter table public.films add column if not exists backdrop_url text;

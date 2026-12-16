-- Нээлттэй лицензтэй киноны эх сурвалж, хэл
alter table public.films
  add column if not exists source_url text check (source_url ~ '^https://'),
  add column if not exists language text;

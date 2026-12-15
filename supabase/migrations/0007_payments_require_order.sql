-- АНХААР: 0006-г ашигладаг шинэ код deploy хийгдсэний ДАРАА ажиллуулна.
alter table public.payments alter column order_id set not null;
drop function if exists public.settle_payment(uuid, int, timestamptz);

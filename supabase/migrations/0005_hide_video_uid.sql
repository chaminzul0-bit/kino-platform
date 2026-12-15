-- АНХААР: шинэ код deploy хийгдсэний ДАРАА ажиллуулна (хуучин код video_uid-г шууд уншдаг).
-- Видеоны ID-г REST API-аар унших боломжгүй болгоно; get_episode_video() л өгнө.
revoke select on public.episodes from anon, authenticated;
grant select (id, film_id, number, title, duration_seconds, subtitle_url, is_free)
  on public.episodes to anon, authenticated;

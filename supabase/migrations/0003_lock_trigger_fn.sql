-- Trigger функцийг REST API-аар гаднаас дуудах боломжгүй болгоно (trigger өөрөө ажилласаар байна).
-- is_admin() нь RLS дүрмүүдэд хэрэгтэй тул нээлттэй үлдэнэ; зөвхөн өөрийн эрхийг true/false буцаадаг.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

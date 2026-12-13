-- ingest_event volá pomocné funkce (kontrola a čištění vstupu). Role service_role, pod kterou
-- běží funkce precti-email, na ně neměla právo spuštění, a proto každý zápis skončil chybou 403.
grant execute on function public.ingest_text(jsonb, text, int) to service_role;
grant execute on function public.ingest_num(jsonb, text, numeric, numeric) to service_role;
grant execute on function public.ingest_strs(jsonb, text, int, int) to service_role;
grant execute on function public.ingest_ts(jsonb, text) to service_role;
grant execute on function public.status_rank(text) to service_role;

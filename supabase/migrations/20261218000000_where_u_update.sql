-- Supabase při volání přes API (PostgREST) odmítne UPDATE bez WHERE (chyba 400).
-- Funkce ingest_heartbeat a ingest_finish zapisovaly čas čtení pošty bez WHERE, proto je opravujeme.
-- Podmínka `where id` používá sloupec id, role service_role k němu potřebuje právo čtení.
grant select (id) on public.settings to service_role;

create or replace function public.ingest_heartbeat() returns void
language sql set search_path = public
as $$
  update public.settings set last_mail_read_at = now() where id;
$$;

create or replace function public.ingest_finish(p_processed int, p_ignored int, p_errors int, p_note text default null)
returns void
language plpgsql set search_path = public
as $$
begin
  insert into public.ingest_runs (started_at, finished_at, processed, ignored, errors, note)
    values (now(), now(), greatest(p_processed, 0), greatest(p_ignored, 0), greatest(p_errors, 0), left(p_note, 1000));
  update public.settings set last_mail_read_at = now() where id;
end $$;

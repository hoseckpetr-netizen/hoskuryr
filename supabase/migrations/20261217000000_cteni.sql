-- Čtení pošty v cloudu: práva pro serverovou funkci `precti-email` (role service_role)
-- a „tep“ čtení, aby se čas posledního čtení pošty posouval i ve dnech bez nových zpráv.

create function public.ingest_heartbeat() returns void
language sql set search_path = public
as $$
  update public.settings set last_mail_read_at = now();
$$;

revoke all on function public.ingest_heartbeat() from public, anon, authenticated;

grant execute on function public.ingest_known(text[]) to service_role;
grant execute on function public.ingest_event(jsonb) to service_role;
grant execute on function public.ingest_finish(int, int, int, text) to service_role;
grant execute on function public.ingest_heartbeat() to service_role;

-- Tabulky, do kterých tyto funkce zapisují (volají se pod rolí service_role, ne přes aplikaci).
grant select, insert, update on public.shipments to service_role;
grant select, insert on public.events to service_role;
grant insert on public.ingest_runs to service_role;
grant update (last_mail_read_at) on public.settings to service_role;

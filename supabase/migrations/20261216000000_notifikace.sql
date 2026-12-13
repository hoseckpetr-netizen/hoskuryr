-- Fáze 4: ukládání nastavení, registrace telefonů a výběr upozornění k odeslání.

-- Práva přihlášeného majitele (RLS dál platí).
grant select, update on public.settings to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Práva serverové funkce `notify` (role service_role). Nic víc, než potřebuje.
grant usage on schema public to service_role;
grant select on public.push_subscriptions to service_role;
grant delete on public.push_subscriptions to service_role;
grant select, insert, delete on public.notification_log to service_role;

-- Kam volat funkci notify. Hodnoty zapisuje nasazení (GitHub Actions), tabulka je
-- zamčená: nikdo kromě správce databáze ji nepřečte.
create table public.notify_cfg (
  id boolean primary key default true check (id),
  url text not null
);
alter table public.notify_cfg enable row level security;
revoke all on public.notify_cfg from public, anon, authenticated;

-- Zavolá funkci notify (asynchronně po dokončení transakce). Bez nastavení nic nedělá.
create function public.zavolej_notify() returns void
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select * into c from public.notify_cfg limit 1;
  if not found then return; end if;
  begin
    perform net.http_post(
      url := c.url || '/functions/v1/notify',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := '{}'::jsonb
    );
  exception when others then
    null; -- upozornění nesmí nikdy zablokovat zápis zásilky
  end;
end $$;
revoke all on function public.zavolej_notify() from public, anon, authenticated;

-- Hned při změně stavu na „Doručuje kurýr" vzbudit funkci notify.
create function public.trg_kuryr() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'dorucuje_kuryr' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform public.zavolej_notify();
  end if;
  return new;
end $$;
revoke all on function public.trg_kuryr() from public, anon, authenticated;
create trigger shipments_kuryr after insert or update of status on public.shipments
  for each row execute function public.trg_kuryr();

-- Co se má právě teď odeslat. Funkci volá jen `notify` (service_role).
-- Pravidla: respektuje zapnutí po druzích, tichý čas (upozornění se odloží) a log odeslaného.
create function public.notifikace_k_odeslani()
returns table (shipment_id uuid, kind text, dedupe_key text, title text, body text)
language plpgsql security definer set search_path = '' as $$
declare s public.settings; t time; tiche boolean;
begin
  select * into s from public.settings limit 1;
  if not found or not s.notify_enabled then return; end if;

  t := (now() at time zone s.timezone)::time;
  tiche := case
    when s.quiet_start = s.quiet_end then false
    when s.quiet_start > s.quiet_end then (t >= s.quiet_start or t < s.quiet_end)
    else (t >= s.quiet_start and t < s.quiet_end)
  end;
  if tiche then return; end if;

  return query
  with kandidati as (
    -- nový balík k vyzvednutí (jen z e-mailu, a ne starší než 48 hodin)
    select sh.id, 'vyzvednuti'::text k, ''::text dk, 'Balík k vyzvednutí'::text ti,
           concat_ws(' · ', nullif(sh.shop, ''), nullif(sh.pickup_name, '')) bo
      from public.shipments sh
     where s.notify_pickup and sh.source = 'email' and sh.status = 'k_vyzvednuti'
       and coalesce(sh.last_event_at, sh.created_at) > now() - interval '48 hours'
    union all
    -- blíží se konec lhůty
    select sh.id, 'termin', to_char(sh.pickup_deadline at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI'), 'Končí lhůta k vyzvednutí',
           concat_ws(' · ', nullif(sh.shop, ''), nullif(sh.pickup_name, ''),
                     'do ' || to_char(sh.pickup_deadline at time zone s.timezone, 'FMDD. FMMM. HH24:MI'))
      from public.shipments sh
     where s.notify_deadline and sh.status = 'k_vyzvednuti'
       and sh.pickup_deadline > now() and sh.pickup_deadline <= now() + make_interval(hours => s.deadline_hours)
    union all
    -- kurýr doručuje dnes (hned po změně stavu, jen z e-mailu, ne starší než 24 hodin)
    select sh.id, 'kuryr', '', 'Dnes doručuje kurýr', concat_ws(' · ', nullif(sh.shop, ''), nullif(sh.carrier, ''))
      from public.shipments sh
     where s.notify_courier and sh.source = 'email' and sh.status = 'dorucuje_kuryr'
       and coalesce(sh.last_event_at, sh.created_at) > now() - interval '24 hours'
  )
  select c.id, c.k, c.dk, c.ti, left(coalesce(nullif(c.bo, ''), 'Zásilka'), 200)
    from kandidati c
   where not exists (
     select 1 from public.notification_log l
      where l.shipment_id = c.id and l.kind = c.k and l.dedupe_key = c.dk
   );
end $$;
revoke all on function public.notifikace_k_odeslani() from public, anon, authenticated;
grant execute on function public.notifikace_k_odeslani() to service_role;

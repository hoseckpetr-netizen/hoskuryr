-- Pravidla upozornění (notifikace_k_odeslani). Vše v transakci, na konci se vrátí zpět.
begin;
create function pg_temp.t(n text, ok boolean) returns void language plpgsql as $$
begin raise notice '%', case when coalesce(ok, false) then 'ok   ' || n else 'CHYBA ' || n end; end $$;
-- seznam druhů upozornění pro jednu zásilku
create function pg_temp.k(id uuid) returns text language sql as $$
  select coalesce(string_agg(kind, ',' order by kind), '') from public.notifikace_k_odeslani() where shipment_id = id $$;

update public.settings set notify_enabled = true, notify_pickup = true, notify_deadline = true, notify_courier = true,
  deadline_hours = 24, quiet_start = '00:00', quiet_end = '00:00';

do $$
declare a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid; txt text;
begin
  insert into public.shipments (shop, status, source, pickup_name, pickup_code, last_event_at)
    values ('N-Alza', 'k_vyzvednuti', 'email', 'Box A', '987654', now()) returning id into a;
  insert into public.shipments (shop, status, source, pickup_name, last_event_at)
    values ('N-Stara', 'k_vyzvednuti', 'email', 'Box B', now() - interval '5 days') returning id into b;
  insert into public.shipments (shop, status, source, pickup_name, last_event_at)
    values ('N-Rucni', 'k_vyzvednuti', 'manual', 'Box C', now()) returning id into c;
  insert into public.shipments (shop, status, source, carrier, last_event_at)
    values ('N-Kuryr', 'dorucuje_kuryr', 'email', 'PPL', now()) returning id into d;
  insert into public.shipments (shop, status, source, pickup_deadline, last_event_at)
    values ('N-Lhuta', 'k_vyzvednuti', 'manual', now() + interval '10 hours', now()) returning id into e;
  insert into public.shipments (shop, status, source, pickup_deadline, last_event_at)
    values ('N-Dale', 'k_vyzvednuti', 'manual', now() + interval '3 days', now()) returning id into f;
  insert into public.shipments (shop, status, source, pickup_deadline, last_event_at)
    values ('N-Po', 'k_vyzvednuti', 'manual', now() - interval '1 hour', now()) returning id into g;

  perform pg_temp.t('nový balík k vyzvednutí se oznámí', pg_temp.k(a) = 'vyzvednuti');
  perform pg_temp.t('starý balík (5 dní) se neoznámí', pg_temp.k(b) = '');
  perform pg_temp.t('ručně přidaný balík se neoznámí jako nový', pg_temp.k(c) = '');
  perform pg_temp.t('kurýr doručuje dnes se oznámí', pg_temp.k(d) = 'kuryr');
  perform pg_temp.t('blížící se lhůta se oznámí', pg_temp.k(e) = 'termin');
  perform pg_temp.t('lhůta za 3 dny se zatím neoznámí', pg_temp.k(f) = '');
  perform pg_temp.t('lhůta po termínu se neoznámí', pg_temp.k(g) = '');

  select body into txt from public.notifikace_k_odeslani() where shipment_id = a;
  perform pg_temp.t('text neobsahuje kód k vyzvednutí', txt not like '%987654%' and txt like '%N-Alza%');

  -- odeslané se neopakuje
  insert into public.notification_log (shipment_id, kind, dedupe_key) values (a, 'vyzvednuti', '');
  perform pg_temp.t('odeslané upozornění se neopakuje', pg_temp.k(a) = '');
  -- změněná lhůta znamená nové upozornění
  insert into public.notification_log (shipment_id, kind, dedupe_key)
    select e, kind, dedupe_key from public.notifikace_k_odeslani() where shipment_id = e;
  perform pg_temp.t('lhůta se po odeslání neopakuje', pg_temp.k(e) = '');
  update public.shipments set pickup_deadline = now() + interval '12 hours' where id = e;
  perform pg_temp.t('posunutá lhůta se oznámí znovu', pg_temp.k(e) = 'termin');

  -- vypínače
  update public.settings set notify_courier = false;
  perform pg_temp.t('vypnutý kurýr se neoznámí', pg_temp.k(d) = '');
  update public.settings set notify_courier = true, notify_deadline = false;
  perform pg_temp.t('vypnutá lhůta se neoznámí', pg_temp.k(e) = '');
  update public.settings set notify_deadline = true, notify_enabled = false;
  perform pg_temp.t('vše vypnuto = nic', (select count(*) from public.notifikace_k_odeslani()) = 0);
  update public.settings set notify_enabled = true;

  -- předstih 6 hodin: lhůta za 12 hodin se zatím neoznámí
  update public.settings set deadline_hours = 6;
  perform pg_temp.t('předstih 6 hodin: lhůta za 12 hodin počká', pg_temp.k(e) = '');
  update public.settings set deadline_hours = 24;

  -- tichý čas (okno kolem současného pražského času, i přes půlnoc)
  update public.settings set
    quiet_start = ((now() at time zone timezone)::time - interval '1 hour')::time,
    quiet_end = ((now() at time zone timezone)::time + interval '1 hour')::time;
  perform pg_temp.t('v tichém čase se nic neodešle', (select count(*) from public.notifikace_k_odeslani()) = 0);
  update public.settings set
    quiet_start = ((now() at time zone timezone)::time + interval '2 hours')::time,
    quiet_end = ((now() at time zone timezone)::time + interval '3 hours')::time;
  perform pg_temp.t('mimo tichý čas se odešle', pg_temp.k(d) = 'kuryr');

  -- změna stavu na „Doručuje kurýr" nesmí zápis zablokovat (bez nastavení nic nevolá)
  update public.shipments set status = 'dorucuje_kuryr' where id = a;
  perform pg_temp.t('trigger kurýra nezablokuje zápis', (select status from public.shipments where id = a) = 'dorucuje_kuryr');
end $$;

-- práva
do $$
begin
  set local role anon;
  begin perform * from public.notifikace_k_odeslani(); raise notice 'CHYBA anon smí volat notifikace_k_odeslani';
  exception when insufficient_privilege then raise notice 'ok   anon nesmí volat notifikace_k_odeslani'; end;
  reset role;
  set local role authenticated;
  begin perform * from public.notifikace_k_odeslani(); raise notice 'CHYBA přihlášený smí volat notifikace_k_odeslani';
  exception when insufficient_privilege then raise notice 'ok   přihlášený nesmí volat notifikace_k_odeslani'; end;
  begin perform public.zavolej_notify(); raise notice 'CHYBA přihlášený smí volat zavolej_notify';
  exception when insufficient_privilege then raise notice 'ok   přihlášený nesmí volat zavolej_notify'; end;
  begin perform 1 from public.notify_cfg; raise notice 'CHYBA přihlášený čte notify_cfg';
  exception when insufficient_privilege then raise notice 'ok   přihlášený nečte notify_cfg'; end;
  reset role;
  set local role service_role;
  perform * from public.notifikace_k_odeslani();
  raise notice 'ok   service_role smí volat notifikace_k_odeslani';
  reset role;
end $$;
rollback;

-- Sloučení zásilek z aplikace (role authenticated, majitel) a párování obchodu podle domény.
do $$
declare r jsonb; a uuid; b uuid; n int; ev int;
begin
  insert into public.app_owner (email) values ('slouceni@example.com');
  -- dva e-maily téhož obchodu, název jiný, doména stejná: patří k jedné zásilce
  set local role service_role;
  r := public.ingest_event('{"message_id":"sl-1","thread_id":"t","occurred_at":"2026-12-05T10:00:00+01:00","event_type":"objednano","confidence":0.9,"shop":"Kavaprodej","order_numbers":["SL1"],"shop_domain":"kavaprodej.cz"}'::jsonb);
  a := (r->>'shipment_id')::uuid;
  r := public.ingest_event('{"message_id":"sl-2","thread_id":"t","occurred_at":"2026-12-05T11:00:00+01:00","event_type":"objednano","confidence":0.9,"shop":"Káva prodej","order_numbers":["SL1"],"shop_domain":"kavaprodej.cz"}'::jsonb);
  if (r->>'shipment_id')::uuid = a and r->>'result' = 'updated' then raise notice 'ok   stejný obchod podle domény se spáruje i při jiném názvu';
  else raise notice 'CHYBA spárování podle domény: %', r; end if;
  reset role;

  -- ruční sloučení dvou zásilek
  insert into public.shipments (shop, source, shop_domain) values ('Sloučit A', 'manual', '') returning id into a;
  insert into public.shipments (shop, source, shop_domain) values ('Sloučit B', 'manual', 'sloucit.cz') returning id into b;
  insert into public.events (shipment_id, message_id, event_type, occurred_at, summary) values (b, 'sl-b', 'objednano', now(), 'x');
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"slouceni@example.com"}', true);
  set local role authenticated;
  perform public.merge_shipments(a, b);
  select count(*) into n from public.shipments where id in (a, b);
  select count(*) into ev from public.events where shipment_id = a;
  reset role;
  if n = 1 and ev = 1 then raise notice 'ok   majitel sloučí zásilky z aplikace a události se přesunou';
  else raise notice 'CHYBA sloučení: zásilek %, událostí %', n, ev; end if;
  if (select shop_domain from public.shipments where id = a) = 'sloucit.cz' then raise notice 'ok   sloučení doplní doménu obchodu';
  else raise notice 'CHYBA doména po sloučení'; end if;

  -- sloučená zásilka je dál (k vyzvednutí) než ta, do které se slučuje (na cestě): vyhraje pokročilejší stav
  insert into public.shipments (shop, source, status) values ('Stav A', 'manual', 'na_ceste') returning id into a;
  insert into public.shipments (shop, source, status) values ('Stav B', 'manual', 'k_vyzvednuti') returning id into b;
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"slouceni@example.com"}', true);
  set local role authenticated;
  perform public.merge_shipments(a, b);
  reset role;
  if (select status from public.shipments where id = a) = 'k_vyzvednuti' then raise notice 'ok   sloučení vezme pokročilejší stav';
  else raise notice 'CHYBA stav po sloučení zůstal %', (select status from public.shipments where id = a); end if;
end $$;

-- Události zůstávají neměnné: jiný sloupec než shipment_id se přepsat nesmí.
do $$
begin
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"slouceni@example.com"}', true);
  set local role authenticated;
  update public.events set summary = 'změna' where message_id = 'sl-b';
  reset role;
  raise notice 'CHYBA aplikace smí upravit text události';
exception when insufficient_privilege then
  reset role;
  raise notice 'ok   aplikace nesmí přepsat text události';
end $$;

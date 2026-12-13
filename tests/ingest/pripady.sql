-- Zvláštní případy ingest_event. Běží po šesti vzorcích (viz run.sh).
-- Každá kontrola vypíše „ok“ nebo „CHYBA“.
create function pg_temp.t(n text, ok boolean) returns void language plpgsql as $$
begin raise notice '%', case when coalesce(ok, false) then 'ok   ' || n else 'CHYBA ' || n end; end $$;

create function pg_temp.p(msg text, at text, typ text, extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('message_id', msg, 'occurred_at', at, 'event_type', typ, 'confidence', 0.95) || extra $$;

-- zásilka 03 (Zásilkovna) je v databázi se sledovacím číslem Z1000000001
create function pg_temp.sid(trk text) returns uuid language sql as $$
  select id from public.shipments where trk = any(tracking_numbers) $$;

do $$
declare r jsonb; n0 int; id03 uuid := pg_temp.sid('Z1000000001'); s public.shipments;
begin
  select count(*) into n0 from public.shipments;
  perform pg_temp.t('na začátku je 5 zásilek', n0 = 5);

  -- 1) stejný e-mail podruhé nic nezmění
  r := public.ingest_event(pg_temp.p('01-alza-objednavka.txt', '2026-11-20T20:38:24+01:00', 'objednano'));
  perform pg_temp.t('duplicitní message_id → duplicate', r ->> 'result' = 'duplicate');
  perform pg_temp.t('duplicita nevytvoří zásilku', (select count(*) from public.shipments) = n0);

  -- 2) starší e-mail nevrátí stav a nepřepíše hodnoty
  r := public.ingest_event(pg_temp.p('x-old', '2026-11-21T10:00:00+01:00', 'na_ceste',
        '{"shop":"Alza","order_numbers":["1000000001"],"carrier":"PPL"}'));
  select * into s from public.shipments where 'x-old' = (select message_id from public.events where message_id = 'x-old') and shop = 'Alza';
  perform pg_temp.t('starší e-mail: spárováno s Alzou', r ->> 'result' = 'updated');
  perform pg_temp.t('starší e-mail nevrátí stav zpět', s.status = 'k_vyzvednuti');
  perform pg_temp.t('starší e-mail nepřepíše dopravce', s.carrier = 'Alza');

  -- 3) sledovací číslo s mezerami a malými písmeny se spáruje
  r := public.ingest_event(pg_temp.p('x-trk', '2026-12-05T08:00:00+01:00', 'na_ceste', '{"tracking_numbers":["z 100 0000 001"]}'));
  perform pg_temp.t('sledovací číslo se spáruje i s mezerami', r ->> 'result' = 'updated' and (r ->> 'shipment_id')::uuid = id03);
  perform pg_temp.t('žádná nová zásilka po spárování', (select count(*) from public.shipments) = n0);

  -- 4) prázdná hodnota nepřepíše vyplněnou
  perform public.ingest_event(pg_temp.p('x-empty', '2026-12-05T09:00:00+01:00', 'k_vyzvednuti',
        '{"tracking_numbers":["Z1000000001"],"pickup":{"code":"","name":""}}'));
  select * into s from public.shipments where id = id03;
  perform pg_temp.t('prázdný kód nepřepíše kód', s.pickup_code = '123456');
  perform pg_temp.t('prázdný název nepřepíše místo', s.pickup_name = 'Z-BOX Pardubice, Vzorová 4');

  -- 5) novější e-mail přepíše termín
  perform public.ingest_event(pg_temp.p('x-newer', '2026-12-06T09:00:00+01:00', 'pripomenuti',
        '{"tracking_numbers":["Z1000000001"],"pickup":{"deadline":"2026-12-08T23:59:00+01:00"}}'));
  select * into s from public.shipments where id = id03;
  perform pg_temp.t('novější e-mail přepíše termín', s.pickup_deadline = '2026-12-08T23:59:00+01:00'::timestamptz);
  perform pg_temp.t('připomenutí nezmění stav', s.status = 'k_vyzvednuti');

  -- 6) zamčené pole se nemění, ostatní ano
  update public.shipments set locked_fields = '{pickup_code}' where id = id03;
  perform public.ingest_event(pg_temp.p('x-lock', '2026-12-06T10:00:00+01:00', 'pripomenuti',
        '{"tracking_numbers":["Z1000000001"],"pickup":{"code":"999999","deadline":"2026-12-09T23:59:00+01:00"}}'));
  select * into s from public.shipments where id = id03;
  perform pg_temp.t('zamčený kód zůstal', s.pickup_code = '123456');
  perform pg_temp.t('nezamčený termín se změnil', s.pickup_deadline = '2026-12-09T23:59:00+01:00'::timestamptz);
  update public.shipments set locked_fields = '{status}' where id = id03;
  perform public.ingest_event(pg_temp.p('x-lockst', '2026-12-06T11:00:00+01:00', 'vyzvednuto', '{"tracking_numbers":["Z1000000001"]}'));
  perform pg_temp.t('zamčený stav se nezměnil', (select status from public.shipments where id = id03) = 'k_vyzvednuti');
  update public.shipments set locked_fields = '{}' where id = id03;

  -- 7) stav jde jen dopředu
  perform public.ingest_event(pg_temp.p('x-done', '2026-12-06T12:00:00+01:00', 'vyzvednuto', '{"tracking_numbers":["Z1000000001"]}'));
  select * into s from public.shipments where id = id03;
  perform pg_temp.t('vyzvednuto posune stav', s.status = 'vyzvednuto');
  perform pg_temp.t('vyzvednuto vyplní picked_up_at', s.picked_up_at = '2026-12-06T12:00:00+01:00'::timestamptz);
  perform public.ingest_event(pg_temp.p('x-late', '2026-12-04T12:00:00+01:00', 'k_vyzvednuti', '{"tracking_numbers":["Z1000000001"]}'));
  perform public.ingest_event(pg_temp.p('x-cancel', '2026-12-07T12:00:00+01:00', 'zruseno', '{"tracking_numbers":["Z1000000001"]}'));
  perform pg_temp.t('starý e-mail ani zrušení nevrátí vyzvednutou zásilku',
    (select status from public.shipments where id = id03) = 'vyzvednuto');
  perform pg_temp.t('události se přesto zapsaly do časové osy', (select count(*) from public.events where shipment_id = id03) >= 8);

  -- 8) nízká jistota → ke kontrole
  r := public.ingest_event(pg_temp.p('x-low', '2026-12-01T10:00:00+01:00', 'objednano',
        '{"confidence":0.5,"shop":"Test","tracking_numbers":["T1"]}'));
  perform pg_temp.t('confidence < 0,8 → needs_review', (r ->> 'needs_review')::boolean);
  r := public.ingest_event(pg_temp.p('x-hi', '2026-12-01T10:00:00+01:00', 'objednano', '{"confidence":0.8,"shop":"Test2","tracking_numbers":["T2"]}'));
  perform pg_temp.t('confidence 0,8 není ke kontrole', not (r ->> 'needs_review')::boolean);

  -- 10) ignorovano
  r := public.ingest_event(pg_temp.p('x-ign', '2026-12-01T10:00:00+01:00', 'ignorovano'));
  perform pg_temp.t('ignorovano → ignored', r ->> 'result' = 'ignored');
  perform pg_temp.t('ignorovano zapíše jen událost bez zásilky',
    exists (select 1 from public.events where message_id = 'x-ign' and shipment_id is null));
  r := public.ingest_event(pg_temp.p('x-ign', '2026-12-01T10:00:00+01:00', 'ignorovano'));
  perform pg_temp.t('ignorovaný e-mail se nečte znovu', r ->> 'result' = 'duplicate');

  -- 11) stejné zboží u stejného obchodu se neslučuje, jen se označí
  perform public.ingest_event(pg_temp.p('x-a', '2026-12-01T10:00:00+01:00', 'objednano',
        '{"shop":"Obchod X","order_numbers":["A1"],"items":[{"name":"Kabel","qty":1}]}'));
  r := public.ingest_event(pg_temp.p('x-b', '2026-12-02T10:00:00+01:00', 'objednano',
        '{"shop":"Obchod X","order_numbers":["B2"],"items":[{"name":"kabel","qty":1}]}'));
  perform pg_temp.t('stejné zboží: dvě samostatné zásilky', (select count(*) from public.shipments where shop = 'Obchod X') = 2);
  perform pg_temp.t('stejné zboží: nová je ke kontrole', (r ->> 'needs_review')::boolean);
  perform pg_temp.t('stejné zboží: původní není ke kontrole',
    not (select needs_review from public.shipments where 'A1' = any(order_numbers)));

  -- 12) připomenutí bez známé zásilky
  r := public.ingest_event(pg_temp.p('x-rem', '2026-12-02T10:00:00+01:00', 'pripomenuti', '{"shop":"Nikdo","order_numbers":["N9"]}'));
  perform pg_temp.t('připomenutí bez zásilky se založí ke kontrole',
    r ->> 'result' = 'created' and (r ->> 'needs_review')::boolean
    and (select status from public.shipments where id = (r ->> 'shipment_id')::uuid) = 'k_vyzvednuti');

  -- 13) číslo objednávky u jiného obchodu se nespáruje, bez obchodu ano (ke kontrole)
  r := public.ingest_event(pg_temp.p('x-noshop', '2026-12-08T10:00:00+01:00', 'na_ceste', '{"order_numbers":["1000000001"]}'));
  perform pg_temp.t('bez obchodu se spáruje podle objednávky a označí ke kontrole',
    r ->> 'result' = 'updated' and (r ->> 'needs_review')::boolean
    and (select shop from public.shipments where id = (r ->> 'shipment_id')::uuid) = 'Alza');
  r := public.ingest_event(pg_temp.p('x-diff', '2026-12-08T11:00:00+01:00', 'objednano',
        '{"shop":"Jiný obchod","order_numbers":["1000000001"]}'));
  perform pg_temp.t('stejné číslo objednávky u jiného obchodu je nová zásilka', r ->> 'result' = 'created');

  -- 14) nová zásilka se založí správně
  r := public.ingest_event(pg_temp.p('x-new', '2026-12-09T10:00:00+01:00', 'objednano',
        '{"shop":"Nový","order_numbers":["Q1"],"items":[{"name":"Věc","qty":2,"price":10}],"total_price":20,"delivery_type":"prodejna"}'));
  select * into s from public.shipments where id = (r ->> 'shipment_id')::uuid;
  perform pg_temp.t('nová zásilka má správná pole',
    s.source = 'email' and s.status = 'objednano' and s.delivery_type = 'prodejna' and s.total_price = 20
    and s.items = '[{"name":"Věc","qty":2,"price":10}]'::jsonb and not s.needs_review);
end $$;

-- 9) neplatný vstup se odmítne a nic se nezapíše
create function pg_temp.bad(n text, j jsonb, expect text) returns void language plpgsql as $$
declare n0 int; e0 int;
begin
  select count(*) into n0 from public.shipments; select count(*) into e0 from public.events;
  begin
    perform public.ingest_event(j);
    perform pg_temp.t(n || ' (mělo selhat)', false);
  exception when others then
    perform pg_temp.t(n, sqlerrm like '%' || expect || '%'
      and (select count(*) from public.shipments) = n0 and (select count(*) from public.events) = e0);
  end;
end $$;

select pg_temp.bad('neznámý klíč se odmítne', pg_temp.p('b1', '2026-12-01T10:00:00+01:00', 'objednano', '{"hack":1}'), 'neznámý klíč');
select pg_temp.bad('neznámý klíč u pickup', pg_temp.p('b2', '2026-12-01T10:00:00+01:00', 'objednano', '{"pickup":{"x":1}}'), 'neznámý klíč');
select pg_temp.bad('neznámý klíč u zboží', pg_temp.p('b3', '2026-12-01T10:00:00+01:00', 'objednano', '{"items":[{"name":"a","x":1}]}'), 'neznámý klíč');
select pg_temp.bad('neplatný event_type', pg_temp.p('b4', '2026-12-01T10:00:00+01:00', 'blabla'), 'event_type');
select pg_temp.bad('datum bez časového pásma', pg_temp.p('b5', '2026-12-01 10:00:00', 'objednano'), 'časovým pásmem');
select pg_temp.bad('příliš dlouhý obchod', pg_temp.p('b6', '2026-12-01T10:00:00+01:00', 'objednano', jsonb_build_object('shop', repeat('x', 300))), 'příliš dlouhé');
select pg_temp.bad('jistota mimo rozsah', pg_temp.p('b7', '2026-12-01T10:00:00+01:00', 'objednano', '{"confidence":2}'), 'rozsah');
select pg_temp.bad('text místo seznamu', pg_temp.p('b8', '2026-12-01T10:00:00+01:00', 'objednano', '{"order_numbers":"abc"}'), 'seznam');
select pg_temp.bad('chybí message_id', '{"occurred_at":"2026-12-01T10:00:00+01:00","event_type":"objednano","confidence":1}'::jsonb, 'message_id');
select pg_temp.bad('neplatné datum', pg_temp.p('b9', '2026-13-45T10:00:00+01:00', 'objednano'), 'datum');
select pg_temp.bad('neplatný způsob doručení', pg_temp.p('b10', '2026-12-01T10:00:00+01:00', 'objednano', '{"delivery_type":"dron"}'), 'delivery_type');

-- pomocné funkce pro úlohu
select pg_temp.t('ingest_known vrací jen známé zprávy',
  (select count(*) from public.ingest_known(array['01-alza-objednavka.txt', 'neexistuje'])) = 1);
select public.ingest_finish(3, 1, 0, 'zkouška');
select pg_temp.t('ingest_finish zapíše běh a čas čtení pošty',
  (select count(*) from public.ingest_runs) = 1 and (select last_mail_read_at from public.settings) is not null);

-- práva: veřejný klíč ani přihlášený uživatel nesmí volat nic z toho
create function pg_temp.denied(n text, sql text) returns void language plpgsql as $$
begin
  execute sql;
  perform pg_temp.t(n || ' (mělo být zakázáno)', false);
exception when insufficient_privilege then
  perform pg_temp.t(n, true);
when others then
  perform pg_temp.t(n || ' (jiná chyba: ' || sqlerrm || ')', false);
end $$;
grant all on function pg_temp.denied(text, text), pg_temp.t(text, boolean), pg_temp.p(text, text, text, jsonb) to public;

set role anon;
select pg_temp.denied('anon nesmí volat ingest_event', $$select public.ingest_event('{}'::jsonb)$$);
select pg_temp.denied('anon nesmí volat ingest_known', $$select public.ingest_known(array['a'])$$);
select pg_temp.denied('anon nesmí volat ingest_finish', $$select public.ingest_finish(0,0,0,'x')$$);
reset role;

insert into public.app_owner values ('majitel@example.com');
select set_config('request.jwt.claims', '{"role":"authenticated","email":"majitel@example.com"}', true) as x \gset
set role authenticated;
select pg_temp.denied('přihlášený majitel nesmí volat ingest_event', $$select public.ingest_event('{}'::jsonb)$$);
select pg_temp.denied('přihlášený majitel nesmí volat ingest_known', $$select public.ingest_known(array['a'])$$);
select pg_temp.denied('přihlášený majitel nesmí volat ingest_finish', $$select public.ingest_finish(0,0,0,'x')$$);
reset role;
delete from public.app_owner;

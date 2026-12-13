-- Funkce `precti-email` volá databázi pod rolí service_role. Ověřuje, že na to má práva,
-- a že aplikace ani veřejný klíč tyto funkce volat nesmí.
do $$
declare r jsonb; n int; runs0 int; t0 timestamptz; t1 timestamptz;
begin
  update public.settings set last_mail_read_at = null;
  set local role service_role;
  select count(*) into n from public.ingest_known(array['x']);
  r := public.ingest_event('{"message_id":"cteni-1","thread_id":"t","occurred_at":"2026-12-01T10:00:00+01:00","event_type":"objednano","confidence":0.9,"shop":"Test","order_numbers":["CT1"],"items":[{"name":"Věc","qty":1,"price":10}]}'::jsonb);
  if r->>'result' <> 'created' then raise notice 'CHYBA service_role: ingest_event vrátil %', r; else raise notice 'ok   service_role zapíše zásilku přes ingest_event'; end if;
  r := public.ingest_event('{"message_id":"cteni-1","thread_id":"t","occurred_at":"2026-12-01T10:00:00+01:00","event_type":"objednano","confidence":0.9,"shop":"Test","order_numbers":["CT1"]}'::jsonb);
  if r->>'result' <> 'duplicate' then raise notice 'CHYBA duplicita: %', r; else raise notice 'ok   stejná zpráva podruhé = duplicate'; end if;
  r := public.ingest_event('{"message_id":"cteni-2","thread_id":"t","occurred_at":"2026-12-02T10:00:00+01:00","event_type":"k_vyzvednuti","confidence":0.95,"shop":"Test","order_numbers":["CT1"],"pickup":{"name":"Výdejna","address":"Ulice 1","code":"1234"}}'::jsonb);
  if r->>'result' <> 'updated' then raise notice 'CHYBA service_role: aktualizace zásilky vrátila %', r; else raise notice 'ok   service_role aktualizuje existující zásilku'; end if;
  r := public.ingest_event('{"message_id":"cteni-3","thread_id":"t","occurred_at":"2026-12-02T11:00:00+01:00","event_type":"ignorovano","confidence":0.9}'::jsonb);
  if r->>'result' <> 'ignored' then raise notice 'CHYBA service_role: ignorovaná zpráva vrátila %', r; else raise notice 'ok   service_role zapíše ignorovanou zprávu'; end if;
  perform public.ingest_finish(1, 0, 0, 'test');
  reset role;
  select last_mail_read_at into t0 from public.settings;
  if t0 is null then raise notice 'CHYBA ingest_finish nenastavil čas čtení'; else raise notice 'ok   ingest_finish nastaví čas posledního čtení'; end if;

  update public.settings set last_mail_read_at = null;
  select count(*) into runs0 from public.ingest_runs;
  set local role service_role;
  perform public.ingest_heartbeat();
  reset role;
  select last_mail_read_at into t1 from public.settings;
  if t1 is null then raise notice 'CHYBA ingest_heartbeat nenastavil čas čtení'; else raise notice 'ok   ingest_heartbeat nastaví čas posledního čtení'; end if;
  if (select count(*) from public.ingest_runs) = runs0
    then raise notice 'ok   heartbeat nezapisuje řádek do ingest_runs'; else raise notice 'CHYBA heartbeat zapsal řádek běhu'; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['ingest_heartbeat()','ingest_known(text[])','ingest_event(jsonb)','ingest_finish(int,int,int,text)'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute')
      then raise notice 'CHYBA anon nebo přihlášený smí volat %', f;
      else raise notice 'ok   anon ani přihlášený nesmí volat %', f; end if;
  end loop;
end $$;

-- Supabase odmítá UPDATE bez WHERE (chyba 400 přes API). Žádná funkce, kterou volá precti-email, ho nesmí obsahovat.
do $$
declare f text; src text;
begin
  foreach f in array array['ingest_heartbeat','ingest_finish','ingest_event'] loop
    select regexp_replace(prosrc, '\s+', ' ', 'g') into src from pg_proc where pronamespace = 'public'::regnamespace and proname = f;
    if exists (select 1 from regexp_matches(src, 'update public\.[a-z_]+ set [^;]*', 'gi') as m where m[1] !~* ' where ')
      then raise notice 'CHYBA % obsahuje UPDATE bez WHERE', f;
      else raise notice 'ok   % nemá UPDATE bez WHERE', f; end if;
  end loop;
end $$;

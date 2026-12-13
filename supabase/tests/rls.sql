-- Ruční kontrola zabezpečení. Vlož celý soubor do Supabase → SQL Editor → Run.
-- Všechno se na konci vrátí zpět (rollback), v databázi nic nezůstane.
-- Každý řádek výsledku musí mít ok = true.
begin;

insert into public.app_owner (email) values ('majitel@example.com');
insert into public.shipments (shop, source) values ('TEST', 'manual');

create temp table vysledky (kontrola text, ok boolean) on commit drop;
grant all on vysledky to anon, authenticated;

-- 1) Nepřihlášený (anon) nesmí číst: dotaz musí skončit chybou oprávnění.
set local role anon;
do $$
begin
  perform 1 from public.shipments;
  insert into vysledky values ('anon čte zásilky (má být zakázáno)', false);
exception when insufficient_privilege then
  insert into vysledky values ('anon nesmí číst zásilky', true);
end $$;
reset role;

-- 2) Cizí přihlášený uživatel nevidí nic.
select set_config('request.jwt.claims', '{"role":"authenticated","email":"cizi@example.com"}', true);
set local role authenticated;
insert into vysledky select 'cizí účet nevidí zásilky', count(*) = 0 from public.shipments;
insert into vysledky select 'cizí účet není majitel', not public.is_owner();
reset role;

-- 3) Majitel zásilku vidí.
select set_config('request.jwt.claims', '{"role":"authenticated","email":"Majitel@Example.com"}', true);
set local role authenticated;
insert into vysledky select 'majitel vidí zásilky', coalesce(bool_or(shop = 'TEST'), false) from public.shipments;
insert into public.shipments (shop, source) values ('TEST2', 'manual');
update public.shipments set shop = 'TEST3' where shop = 'TEST2';
insert into vysledky select 'majitel zapisuje a upravuje zásilky', exists (select 1 from public.shipments where shop = 'TEST3');
delete from public.shipments where shop = 'TEST3';
insert into vysledky select 'majitel maže zásilky', not exists (select 1 from public.shipments where shop = 'TEST3');
reset role;

-- 4) Cizí účet nesmí zapsat.
select set_config('request.jwt.claims', '{"role":"authenticated","email":"cizi@example.com"}', true);
set local role authenticated;
do $$
begin
  insert into public.shipments (shop, source) values ('CIZI', 'manual');
  insert into vysledky values ('cizí účet zapsal zásilku (má být zakázáno)', false);
exception when insufficient_privilege or others then
  insert into vysledky values ('cizí účet nesmí zapsat zásilku', true);
end $$;
reset role;

-- 5) Loga obchodů (tabulka shop_logos): anon nic, cizí nic, majitel jen čte.
insert into public.shop_logos (domain, ok) values ('test.cz', false);
set local role anon;
do $$
begin
  perform 1 from public.shop_logos;
  insert into vysledky values ('anon čte loga (má být zakázáno)', false);
exception when insufficient_privilege then
  insert into vysledky values ('anon nesmí číst loga', true);
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","email":"cizi@example.com"}', true);
set local role authenticated;
insert into vysledky select 'cizí účet nevidí loga', count(*) = 0 from public.shop_logos;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","email":"Majitel@Example.com"}', true);
set local role authenticated;
insert into vysledky select 'majitel vidí loga', count(*) >= 1 from public.shop_logos;
do $$
begin
  insert into public.shop_logos (domain, ok) values ('jiny.cz', false);
  insert into vysledky values ('majitel zapsal logo z aplikace (má být zakázáno)', false);
exception when insufficient_privilege then
  insert into vysledky values ('majitel loga z aplikace jen čte', true);
end $$;
reset role;

select * from vysledky;
rollback;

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

select * from vysledky;
rollback;

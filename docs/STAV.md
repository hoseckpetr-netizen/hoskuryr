# Stav projektu

## Fáze 1: vzhled — hotovo, nasazeno
https://hoseckpetr-netizen.github.io/hoskuryr/

## Fáze 2: Supabase a přihlášení — hotovo a nasazeno, ověřeno jen částečně
Ověřeno: migrace se nasadila, veřejný klíč bez přihlášení nic nepřečte (HTTP 401 u všech tabulek), přihlášení Googlem funguje.
**Neověřeno (Petr přeskočil):** ruční práce se zásilkami na skutečné databázi (přidání, úprava, Sloučit, Vyzvednuto/Zpět), test `supabase/tests/rls.sql` v SQL Editoru, odmítnutí cizího Google účtu, offline a odhlášení na telefonu.

## Fáze 3: čtení pošty — databáze nasazena a ověřena, čeká na nastavení pošty a úlohy
Hotovo a nasazeno:
- Migrace `20261214000000_ingest.sql`: `ingest_event(payload)`, `ingest_known(ids)`, `ingest_finish(...)`. Ověřeno i na skutečné databázi: anon ani přihlášený uživatel je volat nemůže.
- Pravidla funkce navíc oproti docs/DATABAZE.md: novější e-mail smí přepsat dosavadní hodnotu, starší jen doplnit prázdné (shop, zboží a cena se jen doplňují); sledovací čísla se normalizují (bez mezer, velká písmena); připomenutí bez známé zásilky založí záznam ke kontrole; shoda jen podle zboží u stejného obchodu zásilku nesloučí, jen označí novou ke kontrole; čísla objednávek se párují jen u stejného obchodu (chybí-li obchod, spáruje se a označí ke kontrole). Souhrn události generuje databáze, ne e-mail.
- Testy: `tests/ingest/run.sh` (šest vzorků proti `tests/ocekavane.json` + další kontroly včetně práv), běží v GitHub Actions při každém pull requestu.
- Text naplánované úlohy: `docs/UKOL-PRO-CLAUDE.md`.
- Aplikace: odkaz na zdrojové e-maily v Gmailu v Detailu, čas posledního čtení pošty a varování po 24 hodinách v Nastavení.

Oprava po prvním běhu úlohy: úloha zapsala 15 zásilek, ale aplikace je neukázala. Přihlášená role neměla v databázi žádná práva k tabulkám (RLS data povolovalo, ale chybělo `GRANT`), takže čtení končilo „permission denied". Opraveno migrací `20261215000000_prava.sql` (čtení/zápis zásilek, čtení a vkládání událostí, čtení nastavení; anon dál nic). Testovací databáze nyní nepřidává práva automaticky a `supabase/tests/rls.sql` kontroluje i zápis majitele a odmítnutí zápisu cizího účtu. Opravu je nutné sloučit (nasadí se přes Actions).

Napojení úlohy na Supabase (vyřešeno): konektor Supabase v Claude je propojený s přihlášením, které je členem (Administrator) obou organizací. Při propojení se vybírá jedna organizace, proto je vybraná `hoseckpetr-seznam` a konektor vidí **jen projekt hoskuryr** (to je žádoucí: staré projekty jsou před úlohou chráněny). Staré projekty (`abeepipe`, `ELH Tipovačka`) přes konektor nejsou vidět; chceš-li na nich přes konektor pracovat, je nutné ho znovu propojit a vybrat organizaci `hoseckpetr`.
Záložní plán (nepostaveno, není potřeba): Edge Function s vlastním klíčem a naplánovaná úloha v Claude Code na webu.

Co musí udělat Petr:
1. Gmail: štítek + filtr, Seznam: přeposílání (viz chat).
2. V Claude vytvořit naplánovanou úlohu z `docs/UKOL-PRO-CLAUDE.md` (doplnit štítek a ID projektu), několikrát ji spustit ručně a zkontrolovat výsledek v aplikaci.
3. Neověřené body z fáze 2 (viz výše).

## Zbývá
- Fáze 4: notifikace a ukládání nastavení. Fáze 5: přejíždění, doladění, prázdné stavy, export.

# Stav projektu

## Fáze 1: vzhled — hotovo, nasazeno
https://hoseckpetr-netizen.github.io/hoskuryr/

## Fáze 2: Supabase a přihlášení — hotovo a nasazeno, ověřeno jen částečně
Ověřeno: migrace se nasadila, veřejný klíč bez přihlášení nic nepřečte (HTTP 401 u všech tabulek), přihlášení Googlem funguje.
**Neověřeno (Petr přeskočil):** ruční práce se zásilkami na skutečné databázi (přidání, úprava, Sloučit, Vyzvednuto/Zpět), test `supabase/tests/rls.sql` v SQL Editoru, odmítnutí cizího Google účtu, offline a odhlášení na telefonu.

## Fáze 3: čtení pošty — kód hotov, čeká na sloučení a nastavení
Hotovo:
- Migrace `20261214000000_ingest.sql`: `ingest_event(payload)`, `ingest_known(ids)`, `ingest_finish(...)`. Volat je smí jen serverová role (anon i přihlášený uživatel dostanou „permission denied“).
- Pravidla funkce navíc oproti docs/DATABAZE.md: novější e-mail smí přepsat dosavadní hodnotu, starší jen doplnit prázdné (shop, zboží a cena se jen doplňují); sledovací čísla se normalizují (bez mezer, velká písmena); připomenutí bez známé zásilky založí záznam ke kontrole; shoda jen podle zboží u stejného obchodu zásilku nesloučí, jen označí novou ke kontrole; čísla objednávek se párují jen u stejného obchodu (chybí-li obchod, spáruje se a označí ke kontrole). Souhrn události (text v časové ose) generuje databáze, ne e-mail.
- Testy: `tests/ingest/run.sh` (šest vzorků proti `tests/ocekavane.json` + 40 dalších kontrol včetně práv). Běží v GitHub Actions (`.github/workflows/testy.yml`) při každém pull requestu. JSON vstupy ve `tests/ingest/payloady/` jsou vzor toho, co má čtečka z vzorků vyrobit.
- Text naplánované úlohy: `docs/UKOL-PRO-CLAUDE.md` (jeden celek k vložení).
- Aplikace: Detail ukazuje odkaz na zdrojové e-maily v Gmailu, Nastavení ukazuje čas posledního čtení pošty a varuje po 24 hodinách.

Co musí udělat Petr:
1. Sloučit pull request, počkat na zelené Actions (Testy, Databáze, Nasazení).
2. V Seznamu nastavit přeposílání do Gmailu, v Gmailu filtr se štítkem.
3. Vyřešit napojení úlohy na Supabase (otevřené, viz níže).
4. Vytvořit naplánovanou úlohu z `docs/UKOL-PRO-CLAUDE.md`, několikrát ji spustit ručně a zkontrolovat výsledek v aplikaci.

Otevřená otázka: konektor Supabase v Claude je propojený se starým účtem (jiné projekty). Vlastní konektor se nepodařilo najít. Záložní plán: Edge Function s vlastním klíčem jako tenký obal kolem `ingest_event` (zatím nepostaveno, nutno ověřit, že naplánovaná úloha smí volat adresy supabase.co).

## Zbývá
- Fáze 4: notifikace a ukládání nastavení. Fáze 5: přejíždění, doladění, prázdné stavy, export.

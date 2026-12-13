# Stav projektu

## Fáze 1: vzhled — hotovo, nasazeno na GitHub Pages
https://hoseckpetr-netizen.github.io/hoskuryr/

## Fáze 2: Supabase a přihlášení — kód hotov, čeká na nastavení a sloučení
Hotovo v kódu:
- Migrace `supabase/migrations/20261213000000_zaklad.sql`: tabulky, RLS jen pro majitele (`app_owner` + `is_owner()`), funkce `merge_shipments`. Odchylky od návrhu: docs/DATABAZE.md.
- Nasazení migrací: `.github/workflows/supabase.yml` (po sloučení do `main`, zakončené kontrolou, že anon klíč nic nepřečte).
- Přihlášení přes Google (PKCE), obrazovka „Tento účet nemá přístup“ pro cizí účty.
- Přehled, Detail, Archiv, Přidat/Upravit, Ke kontrole a Nastavení pracují s databází. Sloučit, smazat a ruční úpravy (zamykají pole `locked_fields`) fungují.
- Offline: poslední data se uloží do telefonu a jdou jen číst. Odhlášení smaže data i mezipaměť v telefonu.
- Ověřeno proti simulovanému serveru: přihlašovací obrazovka, načtení, odmítnutí cizího účtu, výběr při sloučení, smazání dat po odhlášení. Se skutečným Supabase se ještě nezkoušelo.
- Ruční test zabezpečení: `supabase/tests/rls.sql` (vložit do SQL Editoru).

Co musí udělat Petr (podrobně v chatu):
1. GitHub: Secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`; Variables `SUPABASE_PROJECT_REF`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
2. Google Cloud: OAuth klient, v Supabase zapnout poskytovatele Google a nastavit URL aplikace.
3. V Supabase SQL Editoru vložit svůj e-mail do `app_owner`.
4. Sloučit pull request, počkat na Actions, vyzkoušet přihlášení.

## Zbývá
- Fáze 3: ingest_event, testy nad tests/vzorky, naplánovaná úloha (otevřená otázka: konektor Supabase je u jiného účtu, viz chat).
- Fáze 4: notifikace a ukládání nastavení. Fáze 5: přejíždění, doladění.

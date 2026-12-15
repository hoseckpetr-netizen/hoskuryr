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

## Fáze 4: notifikace a nastavení — napsáno, čeká na sloučení a zprovoznění
Hotovo v kódu (po sloučení se nasadí přes Actions):
- Migrace `20261216000000_notifikace.sql`: práva pro ukládání nastavení a registraci telefonů, `notifikace_k_odeslani()` (všechna pravidla upozornění, tichý čas, log proti opakování), trigger „Doručuje kurýr", zamčená tabulka `notify_cfg` s adresou projektu.
- Edge Function `supabase/functions/notify` (Web Push). Volá ji plánovač každých 15 minut a trigger při změně stavu na „Doručuje kurýr". Zkušební upozornění smí vyvolat jen přihlášený majitel.
- Workflow `Databáze (Supabase)` nasadí funkci a nastaví plánovač (`pg_cron`). Workflow `Vytvořit VAPID klíče` jednorázově vytvoří klíče; soukromý uloží do Supabase, veřejný vypíše.
- Aplikace: Nastavení se ukládá (vypínače, předstih 48/24/6 h, tichý čas), zapnutí upozornění v telefonu, tlačítko Zkušební upozornění, obsluha upozornění ve service workeru.
- Testy: `tests/ingest/notifikace.sql` (pravidla a práva).
Co musí udělat Petr: spustit akci „Vytvořit VAPID klíče", zkopírovat veřejný klíč do GitHub proměnné `VITE_VAPID_PUBLIC_KEY`, znovu spustit „Nasazení na GitHub Pages", na Androidu aplikaci nainstalovat, zapnout upozornění a kliknout na Zkušební upozornění.
Poznámka k zabezpečení: funkce `notify` je volatelná bez přihlášení (nové klíče Supabase nejsou JWT). Cizí volající ale nemůže zadat žádný text ani příjemce, odešle se jen to, co je podle databáze na řadě, a log zaručí, že nic nepřijde dvakrát.

## Fáze 5: doladění — hotovo a ověřeno na telefonu
Přejíždění (doprava Vyzvednuto, doleva Navigovat), animace, prázdné stavy, hláška při chybě načtení, štítek „Možná zastaralé" u objednávek starších 60 dní, export s časovou osou a datem, verze aplikace v Nastavení, návod `docs/OBNOVA.md`.

## Fáze 6: úpravy vzhledu a ovládání (probíhá)
Krok A (napsáno): jeden seznam v Přehledu seřazený podle naléhavosti (po lhůtě → k vyzvednutí → kurýr → na cestě → objednáno), bez rozdělení podle stavu a místa, bez barevného rozlišení druhů (červeně jen po lhůtě), bez tipu k přejíždění; kompaktnější horní lišta s větším logem, ikonou kontroly pošty a Nastavení; kompaktnější Nastavení; menší písmo u názvu zásilky.
Krok B (napsáno, čeká na vyzkoušení na telefonu): skleněný vzhled s decentními odlesky (`docs/DESIGN.md`), tři plovoucí skleněné kapsle dole, animace loga při přechodu mezi stránkami (asi 0,5 s, s omezeným pohybem se vypne), kompaktní Detail se sbalitelným Průběhem doručení, příprava pro průhlednou navigační lištu Androidu (zda ji Samsung použije, je třeba ověřit na telefonu).
Krok A: sloučen a nasazen (PR 13).
Krok C (čtení pošty v cloudu, probíhá): skript v Gmailu (Apps Script) každou minutu pošle nové e-maily funkci `precti-email` v Supabase, ta je přečte přes Claude Haiku 5.5 (bez nástrojů, jen text) a zapíše přes `ingest_event`. Nahradí naplánovanou úlohu na počítači. Provoz: asi 5 až 25 Kč měsíčně, v Console je limit 3 USD měsíčně a vypnuté auto-dobíjení.
- C1 (napsáno): funkce `supabase/functions/precti-email` (ochrana heslem `INGEST_SECRET`, limity délky, už zpracované zprávy se přeskočí a neplatí se), migrace `20261217000000_cteni.sql` (práva role service_role, `ingest_heartbeat`), testy (`tests/ingest/cteni.sql`, `tests/precti-email/payload.test.ts`), workflow `Zkouška čtení e-mailů` (živý test na šesti vzorcích, stojí haléře).
- C2 (napsáno): skript `docs/gmail-skript.gs` a návod `docs/GMAIL-SKRIPT.md`. Heslo a štítek se zadávají do Vlastností skriptu, ne do kódu.
- Oprava (13. 12.): zápis e-mailů selhával chybou 403, protože role service_role neměla právo spustit pomocné funkce `ingest_event` (migrace `20261219000000_pomocne_funkce.sql`, test to nyní hlídá). Zprávy, které skript mezitím 3× zkusil, je třeba po opravě znovu načíst (smazat vlastnost `HOTOVO` a `POKUSY` ve skriptu).
- C3 (čeká): zapnout nový postup, ověřit, vypnout starou úlohu na počítači, přepsat `docs/UKOL-PRO-CLAUDE.md`.

## Zbývá
- Projít neověřené body z fáze 2 a první ostrá upozornění.
- Fáze 7 (tmavý režim): hotovo v kódu. Přepínač v Nastavení → Vzhled (Podle zařízení / Světlý / Tmavý), černý obsidiánový vzhled. Ověřit na telefonu: po otevření aplikace přepnout všechny tři volby, zkontrolovat Přehled, Detail, Archiv a Nastavení.
- Fáze 8 (ikony a štítky obchodů): hotovo v kódu. Loga obchodů zatím chybí, ukazují se štítky s písmenem; logo lze přidat souborem do `src/assets/obchody/` (README tam).
- Fáze 9 (automatická loga): napsáno. Nová migrace `20261220000000_logo_obchodu.sql`, `logo.ts` ve funkci precti-email, tabulka `shop_logos`. Udělej ty: vlož aktualizovaný skript do Apps Scriptu (postup na konci `docs/GMAIL-SKRIPT.md`).
- Opravy (14. 12.): sloučení zásilek v aplikaci nešlo (chybělo právo přepsat sloupec shipment_id u událostí; migrace `20261221000000_slouceni.sql`), potvrzení mazání a sloučení je nové okno ve stylu aplikace (`src/ui/Confirm.tsx`), skupiny v Přehledu jsou samostatné zaoblené tabulky, párování podle čísla objednávky nově bere i stejnou doménu obchodu, stahování loga má záložní zdroj (DuckDuckGo ikony, jen doména).

- Úpravy vzhledu (14. 12.): počítadla nahoře mají větší ikony a menší text, nová ikona „Vše"; spodní lišta je menší; Nastavení je přepracované (karty Upozornění, Vzhled, Pošta a data, Účet s novými skleněnými ikonami), bez hlášky o záloze a bez spodní lišty; oprava dvojitého loga v hlavičce ve světlém režimu.
- Oprava (15. 12.): po sloučení zásilek zůstal stav té, do které se slučovalo (Tomas Arsov byl v přehledu „Na cestě", ač událost říkala „k vyzvednutí"). Migrace `20261222000000_slouceni_stav.sql`: sloučení bere pokročilejší stav a pozdější čas události, plus jednorázová oprava stavů podle událostí.

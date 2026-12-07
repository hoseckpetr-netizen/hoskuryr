# Zadání: Hoškurýr

## 1. Cíl
Na jednom místě vidět, co jsem si objednal, co je na cestě, co si mám vyzvednout, kde, s jakým kódem a do kdy.

## 2. Uživatel a zařízení
Jen já. Android (instalovaná PWA s ikonou na ploše) a počítač (prohlížeč). Světlý i tmavý režim podle zařízení.

## 3. Architektura
- Frontend: statická PWA, Vite + React + TypeScript. Hosting GitHub Pages (veřejný repozitář), nasazení přes GitHub Actions.
- Backend: Supabase (bezplatný plán): Postgres, Auth (přihlášení Googlem), Edge Functions, Cron.
- Vstup dat: naplánovaná úloha Claude čte přes Gmail konektor štítek s přeposlanou poštou a přes Supabase konektor volá databázovou funkci ingest_event (viz docs/UKOL-PRO-CLAUDE.md). Aplikace sama e-maily nečte a nepotřebuje přístup ke Gmailu.
- Notifikace: Web Push (VAPID) z Edge Function, zdarma.

Pozor na bezplatný plán Supabase: projekt se po týdnu bez aktivity pozastaví a nemá automatické zálohy. Pravidelná úloha aktivitu zajistí. Přidej v Nastavení export všech dat do JSON.

## 4. Funkce
### Přehled
- Aktivní zásilky seskupené: K vyzvednutí, Na cestě, Objednáno. Počítadla nahoře fungují jako filtr.
- Přepínač „Podle stavu“ / „Podle místa“.
- Řádek: obchod a zboží, dopravce a místo, kód, „vyzvednout do“, kruhový odpočet (červeně při 2 dnech a méně).
- Doručení kurýrem domů je v sekci Na cestě se štítkem „Kurýr domů“; v den doručení „Dnes doručí kurýr“ a tlačítko pro zavolání kurýrovi, pokud je telefon znám.
- Po lhůtě: řádek zůstane nahoře se štítkem „Po lhůtě“, dokud ho neodkliknu.
- Odkliknutí „Vyzvednuto“ (fajfka nebo přejetí doprava) s možností Zpět. Přejetí doleva: Navigovat.

### Detail zásilky
Velký kód, Kopírovat, „Ukázat kód“ přes celou obrazovku, místo, adresa, otevírací doba, Navigovat (Google Maps), termín, obchod, položky, cena, číslo objednávky, sledovací číslo s odkazem, časová osa, odkaz na zdrojové e-maily v Gmailu. Úprava všech polí. Sloučit s jinou zásilkou. Smazat.

### Archiv a hledání
Hledání v obchodu, zboží, místě a číslech. Filtry dopravce, obchod, místo, období. Seskupení po měsících.

### Ruční přidání
E-shop, zboží, dopravce (i vlastní), sledovací číslo, způsob (výdejní místo / box / prodejna / kurýr domů), místo, kód, termín, stav.

### Ke kontrole
Záznamy s nízkou jistotou (needs_review) označ a nabídni potvrzení nebo opravu. Ručně opravená pole už automat nesmí přepsat.

### Nastavení
- Upozornění zapnout/vypnout celkově i po druzích: nový balík k vyzvednutí; blíží se konec lhůty (volba kolik hodin předem: 48, 24, 6); kurýr doručuje dnes.
- Tichý čas (výchozí 21:00–7:00, časové pásmo Europe/Prague).
- Zkušební upozornění. Export dat. Odhlášení. Datum posledního úspěšného čtení pošty; varování, když je starší než 24 hodin.

## 5. Fáze (každá musí jít vyzkoušet)
1. Kostra PWA, vzhled všech obrazovek s ukázkovými daty, ikony a animace z assets/, nasazení na GitHub Pages.
2. Supabase: tabulky, RLS, přihlášení Googlem jen pro povolený e-mail, ruční přidání a úpravy.
3. Funkce ingest_event + testy nad tests/vzorky (očekávaný výsledek v tests/ocekavane.json). Úloha Claude.
4. Notifikace a nastavení.
5. Doladění: přejíždění, animace, prázdné stavy, export.

## 6. Hotovo znamená
- Bez přihlášení nejde přečíst žádná data (ověř dotazem s anon klíčem). Cizí Google účet se k datům nedostane.
- Opakované zpracování stejného e-mailu nevytvoří duplicitu.
- Starší e-mail nikdy nevrátí zásilku do dřívějšího stavu.
- Aplikace jde na Androidu nainstalovat, otevře se i bez připojení s posledními daty, po odhlášení se data z telefonu smažou.
- Přijde zkušební notifikace na telefon.
- V repozitáři není žádný osobní údaj ani tajný klíč.

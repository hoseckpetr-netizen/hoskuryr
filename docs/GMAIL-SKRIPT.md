# Skript v Gmailu (čtení pošty v cloudu)

Skript je malý „kurýr“ v tvém Gmailu. Každou minutu najde nové zprávy se štítkem zásilek a pošle je do Supabase, kde je přečte Claude Haiku. Nic v Gmailu nemaže, neodesílá ani neoznačuje. Text skriptu je v `docs/gmail-skript.gs`. **Heslo ani název štítku se do něj nepíšou**, patří do „Vlastností skriptu“ (repozitář je veřejný).

## Co potřebuješ
- Heslo `INGEST_SECRET` (aspoň 24 znaků), stejné jako v GitHub Secrets.
- Název štítku v Gmailu, na který se ukládají přeposlané zásilky.

## Postup
1. Otevři https://script.google.com přihlášený **stejným Google účtem jako Gmail**. Klepni na **Nový projekt** (New project).
2. Vlevo nahoře klepni na „Projekt bez názvu“ a přejmenuj ho na `Hoškurýr`.
3. V souboru `Code.gs` smaž všechno, co tam je, a vlož celý obsah souboru `docs/gmail-skript.gs` (v repozitáři na GitHubu ho otevři, klepni na **Raw**, vyber vše a zkopíruj). Klepni na ikonu diskety (Uložit).
4. **Zúžení oprávnění (doporučeno):** vlevo klepni na ozubené kolo **Nastavení projektu** (Project Settings) a zapni **Zobrazit soubor manifestu appsscript.json v editoru**. Vrať se vlevo na **Editor** (ikona `<>`), otevři soubor `appsscript.json` a celý obsah nahraď tímto:
   ```json
   {
     "timeZone": "Europe/Prague",
     "exceptionLogging": "STACKDRIVER",
     "runtimeVersion": "V8",
     "oauthScopes": [
       "https://www.googleapis.com/auth/gmail.readonly",
       "https://www.googleapis.com/auth/script.external_request",
       "https://www.googleapis.com/auth/script.scriptapp"
     ]
   }
   ```
   Uložit. Skript pak smí Gmail jen **číst** (ne mazat ani odesílat).
5. Klepni na ozubené kolo **Nastavení projektu**, sjeď dolů na **Vlastnosti skriptu** (Script properties) a klepni na **Přidat vlastnost skriptu** (Add script property). Přidej dvě:
   - `HESLO` = tvoje heslo `INGEST_SECRET`,
   - `STITEK` = název štítku (přesně jako v Gmailu).

   Klepni na **Uložit vlastnosti skriptu**.
6. Vrať se na **Editor**. Nahoře vedle tlačítka **Spustit** (Run) vyber ze seznamu funkci `zkouska` a klepni na **Spustit**.
7. Google se zeptá na oprávnění: **Zkontrolovat oprávnění** → vyber svůj účet → pokud se objeví „Google tuto aplikaci neověřil“, klepni na **Rozšířené** (Advanced) a pak na **Přejít na Hoškurýr (nebezpečné)**. To je normální u vlastního skriptu. Dole **Povolit** (Allow).
8. Dole se otevře **Protokol provádění** (Execution log). Má tam být řádek `Zpracováno: …` (třeba `duplicate, duplicate, created`) a `Provádění dokončeno`. Chybu, pokud nějaká je, mi pošli.
9. Vyber funkci `nastavSpousteni` a klepni na **Spustit**. Tím se zapne spouštění každou minutu. Zkontroluješ to vlevo pod ikonou budíku (**Aktivační procedury** / Triggers): má tam být `zkontrolujPostu`, časový, každou minutu.

## Jak poznáš, že to jede
- V aplikaci v **Nastavení** se čas „Poslední čtení pošty“ posouvá (aspoň každých 15 minut, i když nic nepřišlo).
- Vlevo pod ikonou **Spuštění** (Executions) vidíš každé spuštění skriptu.

## Kdyby něco nešlo
- `Chybí vlastnosti skriptu` → krok 5.
- `Funkce odpověděla 401` → heslo ve skriptu není stejné jako `INGEST_SECRET` v GitHubu.
- `Funkce odpověděla 503` → v Supabase ještě nejsou uložené klíče (spusť v GitHubu znovu akci `Databáze (Supabase)`).
- Skript zprávu po třech neúspěších vzdá (aby se za ni neplatilo pořád dokola). Takový případ je vidět v protokolu a v počtu chyb běhu.
- Vypnutí: spusť funkci `vypniSpousteni`.

## Aktualizace skriptu pro loga obchodů (fáze 9)
Skript nově posílá i doménu odesílatele (např. `alza.cz`, ne celou adresu), aby se k zásilce dalo najít logo obchodu. Je to nepovinné, loga se najdou i bez toho podle textu e-mailu, ale takto je to spolehlivější.
1. Otevři projekt na script.google.com a otevři soubor `Kód.gs` (levý sloupec, **Soubory**).
2. Smaž celý jeho obsah (klikni do kódu, **Ctrl+A**, **Delete**) a vlož nový obsah ze souboru `docs/gmail-skript.gs` z repozitáře (na GitHubu otevři soubor, klikni na ikonu **Copy raw file**).
3. Nahoře klikni na ikonu diskety **Uložit projekt**. Vlastnosti skriptu (HESLO, STITEK) zůstávají, nic dalšího nastavovat nemusíš.


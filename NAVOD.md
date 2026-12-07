# Návod: práce z libovolného zařízení

Soubory budou na **GitHubu** (cloud, zdarma, s historií změn). Kód píše **Claude Code v cloudu**. Na počítači nemusíš nic instalovat.

## 0. Co potřebuješ
- Claude s přístupem ke Claude Code (placené předplatné)
- účet GitHub (github.com), zapni si dvoufázové ověření
- samostatný účet Supabase (supabase.com) jen pro Hoškurýr
- v telefonu aplikaci Claude

## 1. Nahrání souborů na GitHub (jednou, nejlépe z počítače)
1. Rozbal zip.
2. Na github.com vpravo nahoře **+ → New repository**. Název `hoskuryr`, viditelnost **Public**, zaškrtni **Add a README file**, **Create repository**.
3. V repozitáři **Add file → Upload files**.
4. Otevři rozbalenou složku `hoskuryr`, označ vše UVNITŘ (Ctrl+A) a přetáhni do okna prohlížeče. Nepřetahuj samotnou složku hoskuryr.
5. Dole **Commit changes**.
6. Zkontroluj, že v kořeni vidíš `CLAUDE.md`, `NAVOD.md`, `docs`, `assets`, `tests`, `.gitignore`, `.env.example`. Chybějící soubor s tečkou vytvoř přes **Add file → Create new file**.

Export ze Stitche: nejdřív rozbal, pak nahraj stejně do `docs/design/stitch`. Repozitář vidí kdokoli, takže jen vymyšlené údaje.

## 2. Propojení s Claude Code
1. Otevři **claude.ai/code** (v telefonu záložka **Code** v aplikaci Claude).
2. Připoj GitHub podle výzvy. Aplikaci Claude povol jen repozitář `hoskuryr`.
3. Nová session → vyber repozitář `hoskuryr`.

## 3. Jak se pracuje z více zařízení
- Rozdělanou session otevřeš na jiném zařízení pod stejným účtem Claude.
- Claude Code ukládá změny do vedlejší větve. Do aplikace se dostanou, až je sloučíš: **Create pull request** a na GitHubu **Merge pull request**.
- Před novou session vždy sluč předchozí, jinak nová začne ze staré verze.
- Stav projektu je v `docs/STAV.md`, Claude ho průběžně aktualizuje.
- Nepracuj na dvou věcech zároveň ve dvou sessions.

## 4. První zpráva (zkopíruj)
> Přečti CLAUDE.md a všechny soubory v docs/. Zatím nic nepiš do kódu. Shrň mi vlastními slovy, co postavíš, vypiš nejasnosti a navrhni plán fáze 1.

## 5. Fáze 1: vzhled
> Udělej fázi 1 včetně nasazení na GitHub Pages přes GitHub Actions. Řekni mi, co mám na GitHubu nastavit a jak to zkontrolovat.

Obvykle: repozitář **Settings → Pages → Source: GitHub Actions**. Po sloučení počkej na dokončení v záložce **Actions** a otevři adresu aplikace. Na Androidu: Chrome → ⋮ → Instalovat / Přidat na plochu.

## 6. Fáze 2: databáze a přihlášení
Na supabase.com založ projekt v evropském regionu, heslo k databázi ulož do správce hesel.
> Udělej fázi 2. Databázové změny nasazuj přes GitHub Actions. Veď mě nastavením Supabase a přihlášení Googlem klik po kliku. Tajné klíče po mně nechtěj do chatu, řekni mi, kam je mám vložit sám.

Tajné klíče vkládej jen do **GitHub → Settings → Secrets and variables → Actions** a do Supabase. Povolený e-mail zadáš přímo v Supabase.

## 7. Fáze 3: čtení pošty
> Udělej fázi 3 a spusť testy nad tests/vzorky.

Potom:
1. V Seznamu nastav pravidlo přeposílání do Gmailu a v Gmailu filtr se štítkem.
2. V Claude zkontroluj konektory Gmail a Supabase. Supabase musí být ten samostatný účet.
3. Napiš „Vytvoř naplánovanou úlohu“ a vlož text z `docs/UKOL-PRO-CLAUDE.md`.
4. Nejdřív ji několikrát spusť ručně a zkontroluj výsledek.

## 8. Fáze 4 a 5
> Udělej fázi 4. Pošli zkušební notifikaci na můj telefon.

> Udělej fázi 5, projdi seznam „Hotovo znamená“ a u každého bodu ukaž, jak jsi ho ověřil.

## Když něco nefunguje
Popiš, co jsi udělal, co jsi čekal a co se stalo, přidej snímek. Před nahráním zakryj kódy a adresu.
Když selže nasazení, pošli Claude text chyby ze záložky **Actions**.

## Na co myslet
- Supabase konektor má práva k celému účtu a úloha čte e-maily od cizích lidí. Proto samostatný účet.
- Claude Code i čtení pošty čerpají limit předplatného.
- Upozornění na nový balík přijde až po nejbližším běhu úlohy.
- Automatické schvalování u naplánované úlohy zapni, až několik ručních běhů dopadne správně. Pak ale nikdo nekontroluje, co úloha v Supabase dělá.

# Co dělat, když něco přestane fungovat

## Supabase pozastavil projekt (bezplatný plán)
Bezplatný projekt se po týdnu bez aktivity pozastaví. Naplánovaná úloha čte databázi třikrát denně, takže by se to dít nemělo. Kdyby se to stalo (aplikace hlásí „Data se nepodařilo načíst" a dlouho se nic nezměnilo):
1. Přihlas se na https://supabase.com/dashboard k účtu, kde projekt `hoskuryr` je.
2. Otevři projekt. U pozastaveného projektu je tlačítko **Restore project**. Klikni na něj a počkej pár minut.
3. V aplikaci klikni na **Zkusit znovu**.

## Záloha dat
V aplikaci: **Nastavení → Export všech dat (JSON)**. Soubor obsahuje zásilky včetně časové osy a nastavení. Aplikace upozorní, když je záloha starší než měsíc. Bezplatný Supabase se sám nezálohuje.

## Úloha nečte poštu
V **Nastavení** je čas posledního čtení pošty. Když je starší než den, aplikace varuje. Zkontroluj v aplikaci Claude naplánovanou úlohu „Hoškurýr: zásilky z Gmailu do databáze" (spusť ji ručně přes **Run now**) a v Gmailu, jestli přeposlané e-maily mají štítek.

## Upozornění nechodí
V **Nastavení** zkus **Odeslat** zkušební upozornění. Pokud nepřijde, vypni a znovu zapni upozornění v telefonu. Když ani to nepomůže, na GitHubu v záložce **Actions** zkontroluj, že poslední běh **Databáze (Supabase)** je zelený.

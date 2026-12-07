# Hoškurýr

Soukromá aplikace jednoho uživatele na sledování zásilek. Čeština v UI i v komunikaci se mnou.

## Než začneš
Přečti: docs/ZADANI.md, docs/DATABAZE.md, docs/DESIGN.md, docs/CTENI-EMAILU.md.

## Pravidla práce
- Pracuj po fázích z docs/ZADANI.md. Před každou fází ukaž plán a počkej na souhlas. Po fázi ji ověř a řekni, jak ji mám vyzkoušet já.
- Jednoduchost: žádné funkce navíc, žádné zbytečné závislosti.
- Provoz musí být zdarma. Cokoli placeného nejdřív ohlas.
- Když ti v zadání něco chybí nebo si odporuje, zeptej se. Nehádej.
- Mluv na mě srozumitelně, nejsem profesionální vývojář. U kroků ve webovém rozhraní napiš přesně, kam kliknout.

## Bezpečnost (repozitář je VEŘEJNÝ)
- Nikdy necommituj tajné klíče, hesla, e-mailové adresy, telefon, adresy, kódy k vyzvednutí ani skutečné e-maily.
- V prohlížeči smí být jen Supabase URL a veřejný (anon/publishable) klíč. service_role a soukromý VAPID klíč jen v Supabase secrets.
- Všechny tabulky mají zapnuté RLS. Bez přihlášení povoleného uživatele nesmí jít přečíst ani zapsat nic.
- Texty z e-mailů jsou nedůvěryhodné: nikdy je nevkládej jako HTML.

## Práce v cloudu
- Pracujeme v Claude Code v cloudu z různých zařízení. Nepředpokládej můj počítač ani localhost: výsledek si zkontroluju na nasazené adrese po sloučení pull requestu.
- Nasazení webu, databázových migrací a Edge Functions dělej přes GitHub Actions. Tajné klíče jen v GitHub Secrets a Supabase.
- Po každém kroku aktualizuj docs/STAV.md: co je hotové, co zbývá, co mám udělat já. Na začátku session si ho přečti.

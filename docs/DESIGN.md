# Vzhled
Předloha rozložení: docs/design/ (snímky nebo export ze Stitche). Když se liší od tohoto souboru, platí tento soubor.
Styl: velmi kompaktní, moderní, aspoň 6–7 zásilek na obrazovce telefonu.

## Barvy
Tiffany #0ABAB5 (primární tlačítka, aktivní prvky) · tmavá tiffany #05706D (text na světlé) · světlá tiffany #3FD6D0 (text na tmavé)
Černá #0B0B0C · zlatá #C9A227 (jen drobné akcenty) · světlá zlatá #F6E3A1
Světlý režim: pozadí #F7FAFA, plochy #FFFFFF, linky #DDE7E7. Tmavý: pozadí #0B0B0C, plochy #161618, linky #2A2A2E.
Na tiffany tlačítku je černý text. Kontrast textu aspoň 4,5:1.

## Stavy (barva vždy spolu s ikonou nebo textem)
K vyzvednutí #15803D / tmavý #4ADE80 · Na cestě #2563EB / #7CA8FF · Objednáno #64748B / #94A3B8 · Urgentní a po lhůtě #C62828 / #FF7A7A

## Sklo a odlesk (krok B)
Plochy (karty, počítadla, horní lišta, okna, spodní kapsle) jsou poloprůhledné matné sklo: `--pane` / `--pane-strong` + `backdrop-filter: blur(14–22px)`, světlý odlesk nahoře (`--sheen` jako přechod, `--hi` jako vnitřní horní linka), jemná hrana `--edge`. Pozadí aplikace má dvě velmi jemné záře (`--glow1` tiffany, `--glow2` zlatá), aby sklo mělo co lámat. Odlesky jsou decentní, text musí mít kontrast aspoň 4,5:1 i na skle.
Spodní lišta: tři samostatné plovoucí kapsle (Přehled, Archiv, Přidat), mezi nimi je vidět obsah. Přechod mezi stránkami: krátký (asi 0,5 s) zásah symbolu loga, s omezeným pohybem se nezobrazí. Řádek zásilky při tahu (swipe) dostane po dobu tahu plné pozadí.
Android: barva systémových lišt jde jen ovlivnit (`theme-color` podle režimu, okraje aplikace sledují safe area); zda ji systém použije, záleží na zařízení.

## Tvary a efekty
Rádius tlačítek a polí 14 px, karty sekcí 18 px. Plovoucí spodní lišta s efektem matného skla.
Primární tlačítko: přechod #3FD6D0→#0ABAB5, jemný stín; stisk scale 0.97; viditelný focus. Dotykové plochy min. 44 px.
Ikony: vícebarevné duotónové (tiffany, černá, zlatá), jako vlastní SVG komponenty.
Respektuj prefers-reduced-motion.

## Logo
Soubory v assets/ jsou hotové, nepřekresluj je. assets/web/ patří do public/. assets/animace/hoskuryr-uvod-*.svg při startu, hoskuryr-nacitani.svg při čekání. Písmo: Plus Jakarta Sans.

## Tmavý režim „obsidián“ (fáze 7)
- Tři volby v Nastavení → Vzhled: Podle zařízení (výchozí), Světlý, Tmavý. Volba se pamatuje jen v daném zařízení (`localStorage`, klíč `hk-vzhled`).
- Atribut `data-theme` na `<html>` nastavuje skript v `index.html` před vykreslením (nic nebliká); stejný skript mění barvu horní lišty (`theme-color`). Barvy tmavého režimu jsou v `src/styles.css` pod `:root[data-theme='dark']`.
- Pozadí je čistě černé `#000000`, plochy `#0C0C0E`, čáry `#232327`. Loga a úvodní animace mají světlou a tmavou variantu, přepíná je třída `only-light` / `only-dark`.

## Ikony průběhu a štítky obchodů (fáze 8)
- `src/ui/Stage.tsx`: dvoubarevné ikony stavů (objednáno, na cestě, kurýr, k vyzvednutí, vyzvednuto/doručeno, zrušeno, připomenutí) na skleněném štítku s odleskem. Dvojice barev: k vyzvednutí zelená + zlatá, na cestě modrá + tyrkysová, objednáno tyrkysová + zlatá, hotovo zelená + tyrkysová, zrušeno červená + šedá. Používají se v seznamu, Archivu, počítadlech, stavovém štítku a v časové ose Detailu.
- `ShopMark`: malý štítek před názvem obchodu. Má-li složka `src/assets/obchody/` soubor s názvem obchodu (viz tamní README), ukáže se logo, jinak první písmeno názvu na barevném skle. Skutečná loga jsem do repozitáře nedával (nelze je stáhnout a repozitář je veřejný).
- Loga se stahují automaticky (fáze 9): funkce `precti-email` si k zásilce uloží `shop_domain` (z odesílatele nebo odkazů v e-mailu), pak na serveru stáhne ikonu webu (`logo.ts`: jen https a veřejný název, hlídaná přesměrování, max. 60 kB, typ podle obsahu, SVG ne) a uloží ji do tabulky `shop_logos`. Aplikace čte loga jen z té tabulky (`src/data/logos.ts`). Nepovedlo-li se, zkusí se za týden znovu; bez loga zůstává písmeno.


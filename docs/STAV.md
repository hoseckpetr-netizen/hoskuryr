# Stav projektu

## Fáze 1: vzhled (hotovo v kódu, čeká na sloučení a nasazení)
- Kostra PWA: Vite + React + TypeScript, adresy s `#`, písmo Plus Jakarta Sans přibalené v aplikaci (funguje offline).
- Obrazovky s ukázkovými (vymyšlenými) daty: Přehled (podle stavu / podle místa, počítadla jako filtr, odpočet, Vyzvednuto se Zpět), Detail (kód, Kopírovat, Ukázat kód, Navigovat, časová osa), Archiv (hledání, filtry, měsíce), Přidat/Upravit, Ke kontrole, Nastavení (jen náhled, export JSON funguje).
- Ikony: vlastní duotónové SVG (`src/ui/Icon.tsx`). Loga a animace z `assets/` v `public/`.
- Světlý/tmavý režim podle zařízení, `prefers-reduced-motion` respektován.
- Service worker: aplikace se otevře i offline (ověřeno).
- Nasazení: `.github/workflows/deploy.yml` (GitHub Pages při sloučení do `main`).
- Změna oproti `assets/web/manifest.webmanifest`: `start_url` a `scope` jsou `./`, protože aplikace běží v podadrese `/hoskuryr/`.

## Zbývá z fáze 1 / odloženo
- Přejetí prstem (doprava = Vyzvednuto, doleva = Navigovat): ve fázi 5.
- Sloučit zásilky, odhlášení, zkušební upozornění: zatím neaktivní (fáze 2 a 4).

## Co mám udělat já (Petr)
1. Na GitHubu: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Sloučit pull request do `main` (**Create pull request → Merge pull request**).
3. V záložce **Actions** počkat na zelenou fajfku, pak otevřít https://hoseckpetr-netizen.github.io/hoskuryr/
4. Na Androidu: Chrome → ⋮ → Instalovat aplikaci.

## Další krok
Fáze 2: Supabase (tabulky, RLS, přihlášení Googlem). Před startem ukážu plán.

# Jak vypadají skutečné e-maily (zjištěno z 12 ukázek)

## Přeposlání
- Ruční přeposlání ze Seznamu: předmět začíná „Fwd:“, nahoře je můj podpis, pak blok „---------- Původní e‑mail ----------“ s řádky Od, Komu, Datum, Předmět.
- Automatické pravidlo může vypadat jinak (bez bloku). Zvládni obě varianty.
- occurred_at = Datum z původního e-mailu, NE datum přeposlání. Podpis ignoruj.

## Odesílatelé a co z nich vyčíst
| Zdroj | E-mail | Údaje | Pozor |
|---|---|---|---|
| Alza | potvrzení „Už to chystáme“ | číslo obj., položky, doprava AlzaBox, předpokládaný termín | cena dopravy a sleva nejsou zboží |
| Alza | „Připraveno v AlzaBoxu“ | box, adresa, GPS z odkazu na mapu, kód (6 číslic s mezerou), „K vyzvednutí do“ | datum bez roku: odvoď z data e-mailu |
| Alza | „Máte poslední možnost“ | totéž | je to připomenutí, ne nová zásilka |
| Allegro | „Koupil a zaplatil jste“ | položky, ceny, celkem, číslo objednávky (UUID), prodejce | ignoruj doporučené produkty; bývají dvě částky celkem, zaplacená je v části Platba |
| Allegro | „Zásilka je na cestě“ | sledovací číslo, položky, odhad | číslo objednávky chybí, páruj opatrně |
| Allegro | „Dnes přijede kurýr“ | sledovací číslo, telefon kurýra | kurýr domů, žádný kód; relativní „dnes“ = den e-mailu |
| Zásilkovna (i „via Pošta Allegro“) | připraveno | číslo Z …, odesílatel, Z-BOX, adresa, GPS, otevírací doba, kód, termín, číslo objednávky | číslice kódu jsou rozsypané po jedné s mezerami |
| PPL | „Převzali jsme zásilku“ | odesílatel, číslo zásilky, PIN, výdejní místo, adresa, otevírací doba | PIN přijde UŽ TEĎ: stav je na_ceste, ne k_vyzvednuti |
| Decathlon | potvrzení | číslo obj., prodejna, adresa, položky, termín „od“ | osobní odběr na prodejně |
| Menší e-shop (papírnictví) | potvrzení | číslo obj., osobní odběr, adresa, položky | |
| Knižní e-shop | potvrzení | číslo obj., Z-BOX, položky, cena | adresa může mít překlep, čísla popisná se v mailu liší |
| Německý e-shop | „Ihre Bestellung“ | číslo balíku DHL, adresa doručení | německy, kurýr domů; adresa doručení je moje, neukládej ji jako výdejní místo |

## Obecně
- Přílohy (obchodní podmínky) nečti.
- Reklamu, právní patičky a doporučené zboží ignoruj.
- Co nejde určit, nech prázdné. Nikdy nevymýšlej kód ani termín.
- Dopravce Balíkovna, DPD a GLS zatím nemáme ve vzorcích. Doplnit, až přijdou.

# Datový model (návrh, uprav podle potřeby a řekni proč)

shipments
  id uuid pk, shop text, items jsonb [{name, qty, price}], total_price numeric, currency text,
  carrier text, delivery_type text (box|vydejni_misto|prodejna|kuryr),
  order_numbers text[], tracking_numbers text[],
  status text (objednano|na_ceste|dorucuje_kuryr|k_vyzvednuti|vyzvednuto|doruceno|zruseno),
  pickup_name text, pickup_address text, pickup_lat numeric, pickup_lng numeric, opening_hours text,
  pickup_code text, pickup_deadline timestamptz, expected_delivery date, courier_phone text,
  needs_review boolean, locked_fields text[], source text (email|manual),
  created_at, updated_at, picked_up_at

events
  id uuid pk, shipment_id fk, message_id text UNIQUE, thread_id text, event_type text,
  occurred_at timestamptz (datum PŮVODNÍHO e-mailu), summary text, created_at

settings (jeden řádek), push_subscriptions, notification_log (ať se upozornění neposílá dvakrát), ingest_runs

„Po lhůtě“ se neukládá, počítá se: status = k_vyzvednuti a pickup_deadline < now().

## ingest_event(payload jsonb) returns jsonb
Jediný vstup automatu. Vstup:
{ "message_id": "...", "thread_id": "...", "occurred_at": "ISO 8601 s posunem",
  "event_type": "objednano|na_ceste|dorucuje_kuryr|k_vyzvednuti|pripomenuti|vyzvednuto|doruceno|zruseno|ignorovano",
  "confidence": 0..1, "shop": "", "carrier": "", "delivery_type": "",
  "order_numbers": [], "tracking_numbers": [], "items": [], "total_price": null, "currency": "CZK",
  "pickup": {"name":"","address":"","lat":null,"lng":null,"opening_hours":"","code":"","deadline":null},
  "expected_delivery": null, "courier_phone": null }
Chování:
- známé message_id: nedělat nic
- párování v pořadí: shodné tracking_number; shodné order_number u stejného obchodu; jinak nová zásilka. Nikdy neslučovat jen podle názvu zboží, takovou shodu jen označit needs_review.
- stav se posouvá jen dopředu podle occurred_at; prázdná hodnota nepřepíše vyplněnou; locked_fields se nemění
- confidence < 0.8 → needs_review
- validovat typy a délky, neznámé klíče odmítnout
- funkci nesmí jít volat s anon klíčem ani běžným přihlášeným uživatelem
- event_type ignorovano jen zapíše message_id, ať se e-mail nečte znovu

## Odchylky od návrhu (fáze 2) a proč
- Přibyla tabulka `app_owner` (e-mail majitele, vyplňuje se ručně v Supabase): povolený e-mail nesmí být v repozitáři. Funkce `is_owner()` ji čte a všechny politiky RLS se na ni ptají.
- `events.shipment_id` může být prázdné: e-maily s event_type `ignorovano` nepatří k žádné zásilce.
- `notification_log` má sloupec `dedupe_key` s unikátností (zásilka, druh, klíč): zaručuje, že se upozornění neodešle dvakrát.
- `settings` má konkrétní sloupce (zapnutí po druzích, předstih, tichý čas, `last_mail_read_at`) a smí mít jediný řádek.
- Přibyla funkce `merge_shipments(keep, drop)` pro Sloučit: běží s právy přihlášeného uživatele.
- `notification_log` a `ingest_runs` aplikace jen čte, zapisuje je automat (serverová role).
- Ruční úprava pole zásilky z e-mailu přidá jeho název do `locked_fields` (dělá aplikace).

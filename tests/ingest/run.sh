#!/usr/bin/env bash
# Testy databázové funkce ingest_event. Potřebují prázdnou databázi Postgres:
#   DATABASE_URL=postgres://uzivatel:heslo@host:5432/db  tests/ingest/run.sh
# V GitHub Actions to zajišťuje workflow „Testy“. Databáze se při běhu vyprázdní!
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${DATABASE_URL:?Nastav DATABASE_URL}"
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -At)
fail=0
check() { # název, skutečnost, očekávání
  if [ "$2" = "$3" ]; then echo "  ok   $1"; else echo "  CHYBA $1: čekáno [$3], je [$2]"; fail=1; fi
}

echo "== příprava databáze"
"${PSQL[@]}" -c "drop schema if exists public cascade; create schema public; drop schema if exists auth cascade;" >/dev/null
"${PSQL[@]}" -f tests/ingest/setup.sql >/dev/null
for f in supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done

echo "== vzorky e-mailů (tests/vzorky, očekávání v tests/ocekavane.json)"
for f in tests/vzorky/*.txt; do
  name=$(basename "$f")
  payload=$(cat "tests/ingest/payloady/$name.json")
  "${PSQL[@]}" -c "select public.ingest_event(\$j\$${payload}\$j\$::jsonb)" >/dev/null
done
for name in $(jq -r 'keys[]' tests/ocekavane.json); do
  echo " $name"
  exp() { jq -r --arg n "$name" "$1" tests/ocekavane.json; }
  row() { "${PSQL[@]}" -c "select $1 from public.events e join public.shipments s on s.id = e.shipment_id where e.message_id = '$name'"; }
  for key in $(jq -r --arg n "$name" '.[$n] | keys[]' tests/ocekavane.json); do
    case $key in
      event_type)       check "$key" "$(row 'e.event_type')" "$(exp ".[\"$name\"].event_type")" ;;
      carrier)          check "$key" "$(row 's.carrier')" "$(exp ".[\"$name\"].carrier")" ;;
      delivery_type)    check "$key" "$(row 's.delivery_type')" "$(exp ".[\"$name\"].delivery_type")" ;;
      order_numbers)    check "$key" "$(row "array_to_string(s.order_numbers, ',')")" "$(exp ".[\"$name\"].order_numbers | join(\",\")")" ;;
      tracking_numbers) check "$key" "$(row "array_to_string(s.tracking_numbers, ',')")" "$(exp ".[\"$name\"].tracking_numbers | join(\",\")")" ;;
      pickup_code)      check "$key" "$(row 's.pickup_code')" "$(exp ".[\"$name\"].pickup_code // \"\"")" ;;
      pickup_address)   check "$key" "$(row 's.pickup_address')" "$(exp ".[\"$name\"].pickup_address // \"\"")" ;;
      items_count)      check "$key" "$(row 'jsonb_array_length(s.items)')" "$(exp ".[\"$name\"].items_count")" ;;
      deadline)
        want=$(exp ".[\"$name\"].deadline // \"\"")
        got=$(row "coalesce(extract(epoch from s.pickup_deadline)::bigint::text, '')")
        [ -n "$want" ] && want=$(date -d "$want" +%s)
        check "$key" "$got" "$want" ;;
      *) echo "  CHYBA neznámý klíč očekávání: $key"; fail=1 ;;
    esac
  done
done
check "Alza: objednávka a připravení jsou jedna zásilka" "$("${PSQL[@]}" -c "select count(*) from public.shipments where shop = 'Alza'")" "1"
check "Alza: stav po dvou e-mailech" "$("${PSQL[@]}" -c "select status from public.shipments where shop = 'Alza'")" "k_vyzvednuti"

echo "== zvláštní případy"
out=$("${PSQL[@]}" -v ON_ERROR_STOP=1 -f tests/ingest/pripady.sql 2>&1) || { echo "$out"; fail=1; }
echo "$out" | sed -E 's/^psql:[^ ]+ NOTICE:  //' | sed '/^[[:space:]]*$/d; s/^/  /'
echo "$out" | grep -q 'CHYBA' && fail=1

echo "== pravidla upozornění"
out=$("${PSQL[@]}" -v ON_ERROR_STOP=1 -f tests/ingest/notifikace.sql 2>&1) || { echo "$out"; fail=1; }
echo "$out" | sed -E 's/^psql:[^ ]+ NOTICE:  //' | grep -E '^(ok|CHYBA)' | sed 's/^/  /'
echo "$out" | grep -q 'CHYBA' && fail=1

echo "== čtení pošty v cloudu (práva service_role)"
out=$("${PSQL[@]}" -v ON_ERROR_STOP=1 -f tests/ingest/cteni.sql 2>&1) || { echo "$out"; fail=1; }
echo "$out" | sed -E 's/^psql:[^ ]+ NOTICE:  //' | grep -E '^(ok|CHYBA)' | sed 's/^/  /'
echo "$out" | grep -q 'CHYBA' && fail=1

echo "== sloučení zásilek a párování podle domény"
out=$("${PSQL[@]}" -v ON_ERROR_STOP=1 -f tests/ingest/slouceni.sql 2>&1) || { echo "$out"; fail=1; }
echo "$out" | sed -E 's/^psql:[^ ]+ NOTICE:  //' | grep -E '^(ok|CHYBA)' | sed 's/^/  /'
echo "$out" | grep -q 'CHYBA' && fail=1

echo "== zabezpečení (supabase/tests/rls.sql)"
rls=$("${PSQL[@]}" -f supabase/tests/rls.sql 2>&1) || { echo "$rls"; fail=1; }
echo "$rls" | grep -E '\|' | sed 's/^/  /'
echo "$rls" | grep -E '\|f$' && fail=1

[ "$fail" = 0 ] && echo "VŠE V POŘÁDKU" || { echo "NĚCO SELHALO"; exit 1; }

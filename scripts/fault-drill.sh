#!/bin/sh
# Внася случайно избран отказ, докато текат поръчки.
# Кой отказ е избран се записва в otkaz.txt и се чете чак след като причината е намерена от дневниците.
set -eu

inject() {
  case "$1" in
    0) echo "таблицата products е заключена за 6 секунди"
       docker compose exec -T db psql -q -U pazarche -d pazarche -c \
         "BEGIN; LOCK TABLE products IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(6); COMMIT;" >/dev/null ;;
    1) echo "таблицата orders е заключена за 6 секунди"
       docker compose exec -T db psql -q -U pazarche -d pazarche -c \
         "BEGIN; LOCK TABLE orders IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(6); COMMIT;" >/dev/null ;;
    2) echo "каталогът е замразен за 6 секунди"
       docker compose pause catalog >/dev/null 2>&1; sleep 6; docker compose unpause catalog >/dev/null 2>&1 ;;
    3) echo "базата е спряна за 6 секунди"
       docker compose stop -t 1 db >/dev/null 2>&1; sleep 6; docker compose start db >/dev/null 2>&1 ;;
  esac
}

stock() { curl -s http://127.0.0.1:3001/products/4 | grep -oE '"stock":[0-9]+'; }

choice=$(( $(od -An -N2 -tu2 /dev/urandom) % 4 ))
echo "наличност преди: $(stock)"
( sleep 3; inject "$choice" > otkaz.txt ) &
drill=$!

i=1
while [ $i -le 14 ]; do
  curl -s -m 10 -o /dev/null -w "poruchka-$i %{http_code} %{time_total}s\n" \
    -X POST http://127.0.0.1:3002/orders -H 'content-type: application/json' \
    -H "x-request-id: poruchka-$i" -d '{"productId":4,"quantity":1}' || true
  i=$((i + 1)); sleep 0.7
done
wait $drill; sleep 3
echo "наличност след: $(stock)"

echo "== Дневници =="
docker compose logs --no-log-prefix catalog orders | grep -E 'poruchka-|връзката' | cut -c1-420
echo "== Показатели на поръчките =="
curl -s http://127.0.0.1:3002/metrics
echo "== Тайни в дневниците =="
if docker compose logs catalog orders | grep -E 'dev-only'; then echo "Намерена е тайна"; exit 1; else echo "няма"; fi

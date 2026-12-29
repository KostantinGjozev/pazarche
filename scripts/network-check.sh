#!/bin/sh
# Показва какво слуша по мрежата и кой има достъп до данните.
# Спира с грешка, ако е отворен друг порт освен 3001 и 3002.
set -eu

echo "== Портове, отворени към машината =="
docker compose ps --format '{{.Service}} {{.Ports}}'

echo "== Какво слуша във всеки контейнер =="
for s in catalog orders db; do
  echo "-- $s"
  docker compose exec -T "$s" netstat -tln
done

echo "== Потребители на базата =="
docker compose exec -T db psql -U pazarche -d pazarche -c '\du'

echo "== Коя услуга с кой потребител е свързана =="
docker compose exec -T db psql -U pazarche -d pazarche -c \
  "SELECT usename, client_addr, count(*) FROM pg_stat_activity WHERE client_addr IS NOT NULL GROUP BY 1, 2"

open=$(docker compose ps --format '{{.Ports}}' | grep -oE ':[0-9]+->' | tr -d ':>-' | sort -u | tr '\n' ' ')
echo "Отворени портове: $open"
[ "$open" = "3001 3002 " ] || { echo "Има неочакван отворен порт"; exit 1; }

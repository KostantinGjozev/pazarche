#!/bin/sh
# Отделен потребител за всяка услуга, само с правата, които ѝ трябват.
set -eu

psql -v ON_ERROR_STOP=1 -v catalog_pw="$CATALOG_DB_PASSWORD" -v orders_pw="$ORDERS_DB_PASSWORD" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE catalog LOGIN PASSWORD :'catalog_pw';
CREATE ROLE orders  LOGIN PASSWORD :'orders_pw';

-- Каталогът чете продукти и променя само наличността им, не и цената.
GRANT SELECT, UPDATE (stock) ON products TO catalog;

-- Поръчките създава и чете поръчки. Цената взима от каталога, не от базата.
GRANT SELECT, INSERT ON orders TO orders;
GRANT USAGE ON SEQUENCE orders_id_seq TO orders;
SQL

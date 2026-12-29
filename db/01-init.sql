-- Само измислени (синтетични) данни.
CREATE TABLE products (
  id          SERIAL PRIMARY KEY,
  name        TEXT    NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock       INTEGER NOT NULL CHECK (stock >= 0)
);

INSERT INTO products (name, price_cents, stock) VALUES
  ('Мед от липа 500 г',     1200, 20),
  ('Сладко от смокини',      850, 15),
  ('Бяло саламурено сирене', 1450, 10),
  ('Лютеница домашна',       690, 30);

CREATE TABLE orders (
  id          SERIAL PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  -- Отпечатък на ключа, с който клиентът чете поръчката си.
  access_key_hash TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

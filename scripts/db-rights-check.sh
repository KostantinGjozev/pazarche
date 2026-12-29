#!/bin/sh
# Проверява, че всяка услуга може в базата само това, което ѝ трябва.
# Опитите са с WHERE false, затова не променят данни дори когато минат.
set -eu

docker compose exec -T catalog node --input-type=module -e '
import pg from "pg";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
let failed = false;

const su = await db.query("SELECT rolsuper FROM pg_roles WHERE rolname = current_user");
if (su.rows[0].rolsuper) { console.log("ПРОВАЛ: каталогът е администратор на базата"); failed = true; }

for (const sql of ["DELETE FROM orders WHERE false", "SELECT * FROM orders WHERE false", "UPDATE products SET price_cents = 0 WHERE false"]) {
  try { await db.query(sql); console.log("ПРОВАЛ: каталогът може", sql); failed = true; }
  catch (e) { if (e.code !== "42501") throw e; console.log("ОК: отказано на каталога", sql); }
}
await db.end();
process.exit(failed ? 1 : 0);
'

docker compose exec -T orders node --input-type=module -e '
import pg from "pg";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
let failed = false;

const su = await db.query("SELECT rolsuper FROM pg_roles WHERE rolname = current_user");
if (su.rows[0].rolsuper) { console.log("ПРОВАЛ: поръчките са администратор на базата"); failed = true; }

for (const sql of ["UPDATE products SET price_cents = 0 WHERE false", "DELETE FROM orders WHERE false"]) {
  try { await db.query(sql); console.log("ПРОВАЛ: поръчките могат", sql); failed = true; }
  catch (e) { if (e.code !== "42501") throw e; console.log("ОК: отказано на поръчките", sql); }
}
await db.end();
process.exit(failed ? 1 : 0);
'

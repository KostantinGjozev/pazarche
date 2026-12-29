import pg from "pg";
import { buildApp } from "./app.js";
import { PgProductRepo } from "./products.js";

// Връзката с базата идва само от променлива на средата, никога от кода.
const url = process.env.DATABASE_URL;
const internalKey = process.env.INTERNAL_KEY;
if (!url || !internalKey) {
  console.error("Липсва DATABASE_URL или INTERNAL_KEY");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });
const app = buildApp(new PgProductRepo(pool), internalKey);
const port = Number(process.env.PORT ?? 3001);

app.listen({ port, host: "0.0.0.0" }).then(() => {
  console.log(`Каталог слуша на порт ${port}`);
});

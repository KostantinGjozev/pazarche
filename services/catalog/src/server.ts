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

const pool = new pg.Pool({
  connectionString: url,
  // По-малко от 2-те секунди, след които поръчките се отказват от каталога.
  connectionTimeoutMillis: 1500,
  statement_timeout: 1500,
});
const app = buildApp(new PgProductRepo(pool), internalKey, true);
const port = Number(process.env.PORT ?? 3001);

// Без този ред прекъсната връзка с базата спира целия процес.
pool.on("error", (err) => app.log.error({ err }, "връзката с базата прекъсна"));

app.listen({ port, host: "0.0.0.0" });

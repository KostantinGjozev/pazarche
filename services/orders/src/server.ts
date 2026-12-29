import pg from "pg";
import { buildApp } from "./app.js";
import { HttpCatalogClient } from "./catalog-client.js";
import { PgOrderRepo } from "./orders.js";

const url = process.env.DATABASE_URL;
const catalogUrl = process.env.CATALOG_URL;
const internalKey = process.env.INTERNAL_KEY;
if (!url || !catalogUrl || !internalKey) {
  console.error("Липсва DATABASE_URL, CATALOG_URL или INTERNAL_KEY");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: url,
  connectionTimeoutMillis: 1500,
  statement_timeout: 1500,
});
const app = buildApp(new HttpCatalogClient(catalogUrl, internalKey), new PgOrderRepo(pool), true);
const port = Number(process.env.PORT ?? 3002);

// Без този ред прекъсната връзка с базата спира целия процес.
pool.on("error", (err) => app.log.error({ err }, "връзката с базата прекъсна"));

app.listen({ port, host: "0.0.0.0" });

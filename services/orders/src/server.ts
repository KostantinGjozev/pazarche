import pg from "pg";
import { buildApp } from "./app.js";
import { HttpCatalogClient } from "./catalog-client.js";
import { PgOrderRepo } from "./orders.js";

const url = process.env.DATABASE_URL;
const catalogUrl = process.env.CATALOG_URL;
if (!url || !catalogUrl) {
  console.error("Липсва DATABASE_URL или CATALOG_URL");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });
const app = buildApp(new HttpCatalogClient(catalogUrl), new PgOrderRepo(pool));
const port = Number(process.env.PORT ?? 3002);

app.listen({ port, host: "0.0.0.0" }).then(() => {
  console.log(`Поръчки слуша на порт ${port}`);
});

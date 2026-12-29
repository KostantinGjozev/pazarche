import pg from "pg";
import { buildApp } from "./app.js";
import { PgProductRepo } from "./products.js";

// Връзката с базата идва само от променлива на средата, никога от кода.
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Липсва DATABASE_URL");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });
const app = buildApp(new PgProductRepo(pool));
const port = Number(process.env.PORT ?? 3001);

app.listen({ port, host: "0.0.0.0" }).then(() => {
  console.log(`Каталог слуша на порт ${port}`);
});

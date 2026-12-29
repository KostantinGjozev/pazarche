import { timingSafeEqual } from "node:crypto";
import Fastify from "fastify";
import type { ProductRepo } from "./products.js";

// Връща номера на продукта или undefined, ако не е цяло положително число.
function parseId(raw: string): number | undefined {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

// Сравнява ключа за еднакво време, за да не се отгатва знак по знак.
function sameKey(given: unknown, expected: string): boolean {
  if (typeof given !== "string" || expected === "") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Без ключ промяната на наличността е затворена за всички.
export function buildApp(repo: ProductRepo, internalKey = "") {
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ status: "ok" }));

  app.get("/products", async () => repo.list());

  app.get<{ Params: { id: string } }>("/products/:id", async (req, reply) => {
    const id = parseId(req.params.id);
    if (id === undefined) {
      return reply.code(400).send({ error: "невалиден идентификатор" });
    }
    const product = await repo.get(id);
    if (!product) return reply.code(404).send({ error: "няма такъв продукт" });
    return product;
  });

  app.post<{ Params: { id: string }; Body: { change: number } }>(
    "/products/:id/stock",
    async (req, reply) => {
      if (!sameKey(req.headers["x-internal-key"], internalKey)) {
        return reply.code(403).send({ error: "нямате право на тази промяна" });
      }
      const id = parseId(req.params.id);
      if (id === undefined) {
        return reply.code(400).send({ error: "невалиден идентификатор" });
      }
      const change = req.body?.change;
      if (!Number.isInteger(change) || change === 0) {
        return reply.code(400).send({ error: "change трябва да е цяло число, различно от 0" });
      }
      const product = await repo.changeStock(id, change);
      if (product) return product;
      if (await repo.get(id)) {
        return reply.code(409).send({ error: "няма достатъчна наличност" });
      }
      return reply.code(404).send({ error: "няма такъв продукт" });
    }
  );

  return app;
}

import Fastify from "fastify";
import type { ProductRepo } from "./products.js";

export function buildApp(repo: ProductRepo) {
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ status: "ok" }));

  app.get("/products", async () => repo.list());

  app.get<{ Params: { id: string } }>("/products/:id", async (req, reply) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ error: "невалиден идентификатор" });
    }
    const product = await repo.get(id);
    if (!product) return reply.code(404).send({ error: "няма такъв продукт" });
    return product;
  });

  app.post<{ Params: { id: string }; Body: { change: number } }>(
    "/products/:id/stock",
    async (req, reply) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return reply.code(400).send({ error: "невалиден идентификатор" });
      }
      const product = await repo.changeStock(id, req.body.change);
      if (!product) return reply.code(404).send({ error: "няма такъв продукт" });
      return product;
    }
  );

  return app;
}

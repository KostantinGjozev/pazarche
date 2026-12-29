import Fastify from "fastify";
import type { CatalogClient } from "./catalog-client.js";
import type { OrderRepo } from "./orders.js";

// Връща проверения вход или undefined, ако нещо липсва или не е цяло число.
function parseOrder(body: unknown): { productId: number; quantity: number } | undefined {
  const { productId, quantity } = (body ?? {}) as Record<string, unknown>;
  if (typeof productId !== "number" || !Number.isInteger(productId)) return undefined;
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) return undefined;
  return { productId, quantity };
}

export function buildApp(catalog: CatalogClient, repo: OrderRepo) {
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ status: "ok" }));

  app.post<{ Body: unknown }>(
    "/orders",
    async (req, reply) => {
      const input = parseOrder(req.body);
      if (!input) {
        return reply.code(400).send({ error: "нужни са productId и quantity > 0" });
      }

      const { productId, quantity } = input;

      // Цената се взима от каталога, не от клиента, за да не може да се подправи.
      const product = await catalog.getProduct(productId);
      if (!product) return reply.code(404).send({ error: "няма такъв продукт" });
      if (!(await catalog.changeStock(productId, -quantity))) {
        return reply.code(409).send({ error: "няма достатъчна наличност" });
      }

      try {
        const order = await repo.create({
          productId,
          quantity,
          totalCents: product.priceCents * quantity,
        });
        return reply.code(201).send(order);
      } catch (error) {
        // Бройките вече са взети, затова се връщат, преди да се съобщи грешката.
        await catalog.changeStock(productId, quantity);
        throw error;
      }
    }
  );

  app.get<{ Params: { id: string } }>("/orders/:id", async (req, reply) => {
    const order = await repo.get(Number(req.params.id));
    if (!order) return reply.code(404).send({ error: "няма такава поръчка" });
    return order;
  });

  return app;
}

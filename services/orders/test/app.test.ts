import { describe, it, expect } from "vitest";
import { buildApp } from "../src/app.js";
import { MemoryOrderRepo } from "../src/orders.js";
import type { CatalogClient } from "../src/catalog-client.js";

// Фалшив каталог, за да се тества логиката без мрежа.
const catalog: CatalogClient = {
  async getProduct(id) {
    return id === 1 ? { id: 1, name: "Мед", priceCents: 1200, stock: 3 } : undefined;
  },
};

describe("поръчки", () => {
  it("смята сумата по цената от каталога", async () => {
    const app = buildApp(catalog, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 2 },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().totalCents).toBe(2400);
  });

  it("отказва, ако няма наличност", async () => {
    const app = buildApp(catalog, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 10 },
    });
    expect(res.statusCode).toBe(409);
  });

  it("връща 404 за непознат продукт", async () => {
    const app = buildApp(catalog, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 7, quantity: 1 },
    });
    expect(res.statusCode).toBe(404);
  });
});

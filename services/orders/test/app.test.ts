import { describe, it, expect } from "vitest";
import { buildApp } from "../src/app.js";
import { MemoryOrderRepo } from "../src/orders.js";
import type { CatalogClient } from "../src/catalog-client.js";

// Фалшив каталог с три бройки, за да се тества логиката без мрежа.
function fakeCatalog() {
  const honey = { id: 1, name: "Мед", priceCents: 1200, stock: 3 };
  const client: CatalogClient = {
    async getProduct(id) {
      return id === 1 ? { ...honey } : undefined;
    },
    async changeStock(_id, change) {
      if (honey.stock + change < 0) return false;
      honey.stock += change;
      return true;
    },
  };
  return { client, honey };
}

describe("поръчки", () => {
  it("смята сумата по цената от каталога", async () => {
    const app = buildApp(fakeCatalog().client, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 2 },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().totalCents).toBe(2400);
  });

  it("отказва, ако няма наличност", async () => {
    const app = buildApp(fakeCatalog().client, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 10 },
    });
    expect(res.statusCode).toBe(409);
  });

  it("връща 404 за непознат продукт", async () => {
    const app = buildApp(fakeCatalog().client, new MemoryOrderRepo());
    const res = await app.inject({
      method: "POST", url: "/orders", payload: { productId: 7, quantity: 1 },
    });
    expect(res.statusCode).toBe(404);
  });

  it("не продава една и съща бройка два пъти", async () => {
    const { client, honey } = fakeCatalog();
    const app = buildApp(client, new MemoryOrderRepo());
    const order = () =>
      app.inject({ method: "POST", url: "/orders", payload: { productId: 1, quantity: 2 } });
    expect((await order()).statusCode).toBe(201);
    expect((await order()).statusCode).toBe(409);
    expect(honey.stock).toBe(1);
  });

  it("връща бройките, ако поръчката не се запише", async () => {
    const { client, honey } = fakeCatalog();
    const repo = new MemoryOrderRepo();
    repo.create = async () => { throw new Error("базата не отговаря"); };
    const res = await buildApp(client, repo).inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 2 },
    });
    expect(res.statusCode).toBe(500);
    expect(honey.stock).toBe(3);
  });
});

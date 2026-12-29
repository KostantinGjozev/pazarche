import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, it, expect } from "vitest";
import { buildApp } from "../src/app.js";
import { MemoryOrderRepo } from "../src/orders.js";
import { CatalogError, HttpCatalogClient, type CatalogClient } from "../src/catalog-client.js";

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

  it("казва ясно, че услугата временно не работи, без вътрешни подробности", async () => {
    const { client } = fakeCatalog();
    client.getProduct = async () => { throw new CatalogError("10.0.0.5 не отговаря"); };
    const res = await buildApp(client, new MemoryOrderRepo()).inject({
      method: "POST", url: "/orders", payload: { productId: 1, quantity: 1 },
      headers: { "x-request-id": "proba-1" },
    });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ error: "услугата временно не работи", requestId: "proba-1" });
  });

  it("предава номера на заявката към каталога", async () => {
    const seen: unknown[] = [];
    const server = createServer((req, res) => {
      seen.push(req.headers["x-request-id"]);
      res.statusCode = 404;
      res.end();
    }).listen(0);
    const { port } = server.address() as AddressInfo;
    const app = buildApp(new HttpCatalogClient(`http://127.0.0.1:${port}`, "k"), new MemoryOrderRepo());
    const order = (id: string) =>
      app.inject({
        method: "POST", url: "/orders", payload: { productId: 1, quantity: 1 },
        headers: { "x-request-id": id },
      });
    await order("proba-2");
    await order("лош номер\n".replace(/[^\x20-\x7e]/g, "?"));
    server.close();
    expect(seen[0]).toBe("proba-2");
    expect(seen[1]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("показва поръчката само на този, който има нейния ключ", async () => {
    const app = buildApp(fakeCatalog().client, new MemoryOrderRepo());
    const order = async () =>
      (await app.inject({ method: "POST", url: "/orders", payload: { productId: 1, quantity: 1 } })).json();
    const read = (id: unknown, key?: string) =>
      app.inject({ url: `/orders/${id}`, headers: key ? { "x-order-key": key } : {} });
    const mine = await order();
    const other = await order();

    const ok = await read(mine.id, mine.accessKey);
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ id: mine.id, productId: 1, quantity: 1, totalCents: 1200 });

    // Чужда и несъществуваща поръчка изглеждат еднакво, за да не личи кои номера ги има.
    for (const res of [await read(other.id), await read(other.id, mine.accessKey), await read(999, mine.accessKey), await read("abc", mine.accessKey)]) {
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: "няма такава поръчка" });
    }
  });

  it("спира клиент, който залива с поръчки, преди да вземе бройки", async () => {
    const { client, honey } = fakeCatalog();
    const app = buildApp(client, new MemoryOrderRepo(), false, 1);
    const order = () =>
      app.inject({ method: "POST", url: "/orders", payload: { productId: 1, quantity: 1 } });
    expect((await order()).statusCode).toBe(201);
    expect((await order()).statusCode).toBe(429);
    expect(honey.stock).toBe(2);
  });
});

import { describe, it, expect } from "vitest";
import { buildApp } from "../src/app.js";
import { MemoryProductRepo } from "../src/products.js";

const repo = new MemoryProductRepo([
  { id: 1, name: "Мед от липа", priceCents: 1200, stock: 5 },
]);

describe("каталог", () => {
  it("връща списъка с продукти", async () => {
    const res = await buildApp(repo).inject({ url: "/products" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(1);
  });

  it("връща 404 за продукт, който няма", async () => {
    const res = await buildApp(repo).inject({ url: "/products/99" });
    expect(res.statusCode).toBe(404);
  });

  it("връща 400 за невалиден идентификатор", async () => {
    const res = await buildApp(repo).inject({ url: "/products/abc" });
    expect(res.statusCode).toBe(400);
  });
});

describe("промяна на наличността", () => {
  const KEY = "test-key";
  const fresh = () =>
    buildApp(
      new MemoryProductRepo([{ id: 1, name: "Мед от липа", priceCents: 1200, stock: 5 }]),
      KEY
    );
  const change = (app: ReturnType<typeof buildApp>, payload: unknown, key = KEY) =>
    app.inject({
      method: "POST",
      url: "/products/1/stock",
      payload: payload as object,
      headers: key ? { "x-internal-key": key } : {},
    });

  it("намалява бройките", async () => {
    const app = fresh();
    const res = await change(app, { change: -2 });
    expect(res.statusCode).toBe(200);
    expect(res.json().stock).toBe(3);
    expect((await app.inject({ url: "/products/1" })).json().stock).toBe(3);
  });

  it("отказва, когато бройките не стигат, и не ги променя", async () => {
    const app = fresh();
    const res = await change(app, { change: -6 });
    expect(res.statusCode).toBe(409);
    expect((await app.inject({ url: "/products/1" })).json().stock).toBe(5);
  });

  it("отказва промяна, която не е цяло число", async () => {
    for (const bad of [0, 1.5, "2", null]) {
      expect((await change(fresh(), { change: bad })).statusCode).toBe(400);
    }
  });

  it("отказва на външен човек без ключ или с грешен ключ", async () => {
    const app = fresh();
    expect((await change(app, { change: -5 }, "")).statusCode).toBe(403);
    expect((await change(app, { change: -5 }, "wrong")).statusCode).toBe(403);
    expect((await app.inject({ url: "/products/1" })).json().stock).toBe(5);
  });
});

describe("ограничение на заявките", () => {
  it("спира клиент, който залива каталога, но не и вътрешните заявки", async () => {
    const app = buildApp(repo, "test-key", false, 3);
    const read = (headers = {}) => app.inject({ url: "/products", headers });
    for (let i = 0; i < 3; i++) expect((await read()).statusCode).toBe(200);
    const res = await read();
    expect(res.statusCode).toBe(429);
    expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    expect((await read({ "x-internal-key": "test-key" })).statusCode).toBe(200);
    expect((await app.inject({ url: "/health" })).statusCode).toBe(200);
  });

  it("брои всеки клиент отделно", async () => {
    const app = buildApp(repo, "test-key", false, 1);
    const read = (remoteAddress: string) => app.inject({ url: "/products", remoteAddress });
    expect((await read("10.0.0.1")).statusCode).toBe(200);
    expect((await read("10.0.0.1")).statusCode).toBe(429);
    expect((await read("10.0.0.2")).statusCode).toBe(200);
  });
});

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

import pg from "pg";

export interface Product {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

// Хранилището е зад интерфейс, за да може тестът да работи без база.
export interface ProductRepo {
  list(): Promise<Product[]>;
  get(id: number): Promise<Product | undefined>;
  // undefined означава, че продуктът липсва или бройките не стигат.
  changeStock(id: number, change: number): Promise<Product | undefined>;
}

export class PgProductRepo implements ProductRepo {
  constructor(private pool: pg.Pool) {}

  async list(): Promise<Product[]> {
    const r = await this.pool.query(
      'SELECT id, name, price_cents AS "priceCents", stock FROM products ORDER BY id'
    );
    return r.rows;
  }

  async get(id: number): Promise<Product | undefined> {
    const r = await this.pool.query(
      'SELECT id, name, price_cents AS "priceCents", stock FROM products WHERE id = $1',
      [id]
    );
    return r.rows[0];
  }

  async changeStock(id: number, change: number): Promise<Product | undefined> {
    const r = await this.pool.query(
      `UPDATE products SET stock = stock + $2
       WHERE id = $1 AND stock + $2 >= 0
       RETURNING id, name, price_cents AS "priceCents", stock`,
      [id, change]
    );
    return r.rows[0];
  }
}

export class MemoryProductRepo implements ProductRepo {
  constructor(private items: Product[]) {}
  async list() { return this.items; }
  async get(id: number) { return this.items.find((p) => p.id === id); }
  async changeStock(id: number, change: number) {
    const product = this.items.find((p) => p.id === id);
    if (!product || product.stock + change < 0) return undefined;
    product.stock += change;
    return product;
  }
}

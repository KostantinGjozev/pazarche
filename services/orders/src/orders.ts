import pg from "pg";

export interface Order {
  id: number;
  productId: number;
  quantity: number;
  totalCents: number;
}

export interface OrderRepo {
  create(o: Omit<Order, "id">): Promise<Order>;
  get(id: number): Promise<Order | undefined>;
}

export class PgOrderRepo implements OrderRepo {
  constructor(private pool: pg.Pool) {}

  async create(o: Omit<Order, "id">): Promise<Order> {
    const r = await this.pool.query(
      `INSERT INTO orders (product_id, quantity, total_cents) VALUES ($1, $2, $3)
       RETURNING id, product_id AS "productId", quantity, total_cents AS "totalCents"`,
      [o.productId, o.quantity, o.totalCents]
    );
    return r.rows[0];
  }

  async get(id: number): Promise<Order | undefined> {
    const r = await this.pool.query(
      `SELECT id, product_id AS "productId", quantity, total_cents AS "totalCents"
       FROM orders WHERE id = $1`,
      [id]
    );
    return r.rows[0];
  }
}

export class MemoryOrderRepo implements OrderRepo {
  private items: Order[] = [];
  async create(o: Omit<Order, "id">) {
    const order = { id: this.items.length + 1, ...o };
    this.items.push(order);
    return order;
  }
  async get(id: number) { return this.items.find((x) => x.id === id); }
}

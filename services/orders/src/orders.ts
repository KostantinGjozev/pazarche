import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

export interface Order {
  id: number;
  productId: number;
  quantity: number;
  totalCents: number;
}

// Ключът се показва само веднъж, при създаването. Пази се единствено отпечатъкът му.
export type CreatedOrder = Order & { accessKey: string };

export interface OrderRepo {
  create(o: Omit<Order, "id">): Promise<CreatedOrder>;
  // undefined означава, че поръчката липсва или ключът не е нейният.
  get(id: number, accessKey: string): Promise<Order | undefined>;
}

const newKey = () => randomBytes(24).toString("base64url");
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export class PgOrderRepo implements OrderRepo {
  constructor(private pool: pg.Pool) {}

  async create(o: Omit<Order, "id">): Promise<CreatedOrder> {
    const accessKey = newKey();
    const r = await this.pool.query(
      `INSERT INTO orders (product_id, quantity, total_cents, access_key_hash) VALUES ($1, $2, $3, $4)
       RETURNING id, product_id AS "productId", quantity, total_cents AS "totalCents"`,
      [o.productId, o.quantity, o.totalCents, hash(accessKey)]
    );
    return { ...r.rows[0], accessKey };
  }

  async get(id: number, accessKey: string): Promise<Order | undefined> {
    const r = await this.pool.query(
      `SELECT id, product_id AS "productId", quantity, total_cents AS "totalCents"
       FROM orders WHERE id = $1 AND access_key_hash = $2`,
      [id, hash(accessKey)]
    );
    return r.rows[0];
  }
}

export class MemoryOrderRepo implements OrderRepo {
  private items: { order: Order; keyHash: string }[] = [];

  async create(o: Omit<Order, "id">): Promise<CreatedOrder> {
    const accessKey = newKey();
    const order = { id: this.items.length + 1, ...o };
    this.items.push({ order, keyHash: hash(accessKey) });
    return { ...order, accessKey };
  }

  async get(id: number, accessKey: string): Promise<Order | undefined> {
    return this.items.find((x) => x.order.id === id && x.keyHash === hash(accessKey))?.order;
  }
}

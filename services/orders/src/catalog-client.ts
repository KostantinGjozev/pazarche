export interface CatalogProduct {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

// Поръчките питат каталога през HTTP. Интерфейсът е договорът между двете части.
export interface CatalogClient {
  getProduct(id: number): Promise<CatalogProduct | undefined>;
  // false означава, че бройките не стигат.
  changeStock(id: number, change: number): Promise<boolean>;
}

export class HttpCatalogClient implements CatalogClient {
  constructor(private baseUrl: string, private internalKey: string) {}

  async getProduct(id: number): Promise<CatalogProduct | undefined> {
    const res = await fetch(`${this.baseUrl}/products/${id}`, {
      signal: AbortSignal.timeout(2000),
    });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`каталогът върна ${res.status}`);
    return (await res.json()) as CatalogProduct;
  }

  async changeStock(id: number, change: number): Promise<boolean> {
    const res = await fetch(`${this.baseUrl}/products/${id}/stock`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-key": this.internalKey },
      body: JSON.stringify({ change }),
      signal: AbortSignal.timeout(2000),
    });
    if (res.status === 409) return false;
    if (!res.ok) throw new Error(`каталогът върна ${res.status}`);
    return true;
  }
}

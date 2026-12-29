export interface CatalogProduct {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

// Поръчките питат каталога през HTTP. Интерфейсът е договорът между двете части.
export interface CatalogClient {
  getProduct(id: number): Promise<CatalogProduct | undefined>;
}

export class HttpCatalogClient implements CatalogClient {
  constructor(private baseUrl: string) {}

  async getProduct(id: number): Promise<CatalogProduct | undefined> {
    const res = await fetch(`${this.baseUrl}/products/${id}`, {
      signal: AbortSignal.timeout(2000),
    });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`каталогът върна ${res.status}`);
    return (await res.json()) as CatalogProduct;
  }
}

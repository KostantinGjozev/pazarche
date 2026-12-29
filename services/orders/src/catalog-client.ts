export interface CatalogProduct {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

// Заявката, заради която се вика каталогът: нейният номер и нейният дневник.
export interface Caller {
  id: string;
  log: { info(data: object, text: string): void };
}

// Поръчките питат каталога през HTTP. Интерфейсът е договорът между двете части.
export interface CatalogClient {
  getProduct(id: number, caller: Caller): Promise<CatalogProduct | undefined>;
  // false означава, че бройките не стигат.
  changeStock(id: number, change: number, caller: Caller): Promise<boolean>;
}

export class CatalogError extends Error {
  statusCode = 503;
}

export class HttpCatalogClient implements CatalogClient {
  constructor(private baseUrl: string, private internalKey: string) {}

  async getProduct(id: number, caller: Caller): Promise<CatalogProduct | undefined> {
    const res = await this.call(`/products/${id}`, {}, caller);
    if (res.status === 404) return undefined;
    if (!res.ok) throw new CatalogError(`каталогът върна ${res.status}`);
    return (await res.json()) as CatalogProduct;
  }

  async changeStock(id: number, change: number, caller: Caller): Promise<boolean> {
    const res = await this.call(
      `/products/${id}/stock`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ change }),
      },
      caller
    );
    if (res.status === 409) return false;
    if (!res.ok) throw new CatalogError(`каталогът върна ${res.status}`);
    return true;
  }

  // Всяко извикване носи номера на заявката и оставя ред с времето си.
  private async call(path: string, init: RequestInit, caller: Caller): Promise<Response> {
    const start = performance.now();
    let result = "няма отговор";
    try {
      const res = await fetch(this.baseUrl + path, {
        ...init,
        headers: {
          ...init.headers,
          "x-request-id": caller.id,
          "x-internal-key": this.internalKey,
        },
        signal: AbortSignal.timeout(2000),
      });
      result = String(res.status);
      return res;
    } catch (cause) {
      throw new CatalogError("каталогът не отговаря", { cause });
    } finally {
      caller.log.info(
        { dependency: "catalog", path, result, ms: Math.round(performance.now() - start) },
        "извикване на каталога"
      );
    }
  }
}

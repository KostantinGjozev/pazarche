import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";

// Същият файл е и в другата услуга. Двете нямат общ пакет, за да се изграждат поотделно.

const SAFE_ID = /^[\w-]{1,64}$/;
const SLOW_MS = 300;

// Носител 1: структуриран дневник. Всеки ред е JSON и носи името на услугата.
// Носител 2: номер на заявката, който се приема от предишната услуга или се създава.
export function createApp(service: string, log: boolean): FastifyInstance {
  const app = Fastify({
    logger: log
      ? { base: { service }, timestamp: () => `,"time":"${new Date().toISOString()}"` }
      : false,
    genReqId: (req) => {
      const given = req.headers["x-request-id"];
      return typeof given === "string" && SAFE_ID.test(given) ? given : randomUUID();
    },
  });

  // Носител 3: показатели. Маршрутът е шаблонът, а не адресът, за да няма ред за всеки номер.
  const requests = new Map<string, number>();
  let slow = 0;

  app.addHook("onSend", async (req, reply) => {
    reply.header("x-request-id", req.id);
  });

  app.addHook("onResponse", async (req, reply) => {
    const key = `method="${req.method}",route="${req.routeOptions.url ?? "none"}",status="${reply.statusCode}"`;
    requests.set(key, (requests.get(key) ?? 0) + 1);
    if (reply.elapsedTime > SLOW_MS) slow++;
  });

  app.get("/health", { logLevel: "warn" }, async () => ({ status: "ok" }));

  app.get("/metrics", { logLevel: "warn" }, async (_req, reply) => {
    reply.type("text/plain; version=0.0.4");
    const lines = [...requests].map(([key, n]) => `http_requests_total{${key}} ${n}`);
    return [...lines, `http_requests_slow_total ${slow}`, ""].join("\n");
  });

  // Подробностите остават в дневника. Клиентът вижда само номера на заявката.
  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    const status = error.statusCode ?? 500;
    if (status < 500) return reply.code(status).send({ error: "невалидна заявка" });
    req.log.error({ err: error }, "заявката не мина");
    const text = status === 503 ? "услугата временно не работи" : "вътрешна грешка";
    return reply.code(status).send({ error: text, requestId: req.id });
  });

  return app;
}

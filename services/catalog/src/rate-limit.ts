import type { FastifyInstance, FastifyRequest } from "fastify";

// Същият файл е и в другата услуга, както observability.ts.

const WINDOW_MS = 60_000;

// Брои заявките на всеки адрес за една минута и отказва тези над границата.
// Проверката е преди обработката, затова отказаната заявка не стига до базата.
export function limitRequests(
  app: FastifyInstance,
  max: number,
  exempt: (req: FastifyRequest) => boolean = () => false
) {
  const counts = new Map<string, number>();
  let windowEnds = Date.now() + WINDOW_MS;

  app.addHook("onRequest", async (req, reply) => {
    if (req.routeOptions.url === "/health" || exempt(req)) return;

    const now = Date.now();
    if (now >= windowEnds) {
      counts.clear();
      windowEnds = now + WINDOW_MS;
    }

    const count = (counts.get(req.ip) ?? 0) + 1;
    counts.set(req.ip, count);
    if (count > max) {
      reply.header("retry-after", Math.ceil((windowEnds - now) / 1000));
      return reply.code(429).send({ error: "твърде много заявки, опитайте по-късно" });
    }
  });
}

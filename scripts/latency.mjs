// Мери закъснението на каталога и проверява изискването p95 < 300 ms.
// Употреба: node scripts/latency.mjs [адрес]
const url = process.argv[2] ?? "http://127.0.0.1:3001/products";
// С вътрешния ключ заявките не се ограничават и се мери самият каталог.
const KEY = process.env.INTERNAL_KEY ?? "internal-dev-only";
const TOTAL = 1000;
const PARALLEL = 10;
const LIMIT_MS = 300;

const times = [];
let sent = 0;

async function worker() {
  while (sent < TOTAL) {
    sent++;
    const start = performance.now();
    const res = await fetch(url, { headers: { "x-internal-key": KEY } });
    await res.arrayBuffer();
    if (!res.ok) throw new Error(`каталогът върна ${res.status}`);
    times.push(performance.now() - start);
  }
}

await Promise.all(Array.from({ length: PARALLEL }, worker));
times.sort((a, b) => a - b);
const pick = (p) => times[Math.ceil(times.length * p) - 1].toFixed(1);

console.log(`заявки: ${times.length}, едновременно: ${PARALLEL}`);
console.log(`p50: ${pick(0.5)} ms, p95: ${pick(0.95)} ms, max: ${pick(1)} ms`);

if (Number(pick(0.95)) >= LIMIT_MS) {
  console.error(`Изискването p95 < ${LIMIT_MS} ms не е изпълнено`);
  process.exit(1);
}

// Един клиент праща 400 заявки към каталога. Част от тях трябва да бъдат отказани,
// а поръчките, които също питат каталога, трябва да продължат да минават.
const codes = await Promise.all(
  Array.from({ length: 400 }, () => fetch("http://127.0.0.1:3001/products").then((r) => r.status))
);
const count = (code) => codes.filter((c) => c === code).length;

const order = await fetch("http://127.0.0.1:3002/orders", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ productId: 4, quantity: 1 }),
});

console.log(`приети: ${count(200)}, отказани: ${count(429)}, поръчка по време на заливането: ${order.status}`);
if (count(429) === 0 || count(200) + count(429) !== 400 || order.status !== 201) process.exit(1);

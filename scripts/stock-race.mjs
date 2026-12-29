// 30 клиенти едновременно искат по една бройка от продукт, който има само 10.
// Точно 10 поръчки трябва да минат, а наличността да стане 0.
const catalog = "http://127.0.0.1:3001/products/3";
const before = (await (await fetch(catalog)).json()).stock;

const codes = await Promise.all(
  Array.from({ length: before + 20 }, () =>
    fetch("http://127.0.0.1:3002/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: 3, quantity: 1 }),
    }).then((r) => r.status)
  )
);

const sold = codes.filter((c) => c === 201).length;
const refused = codes.filter((c) => c === 409).length;
const after = (await (await fetch(catalog)).json()).stock;
console.log(`налични: ${before}, продадени: ${sold}, отказани: ${refused}, останали: ${after}`);

if (sold !== before || refused !== 20 || after !== 0) {
  console.error("Продадени са повече или по-малко бройки от наличните");
  process.exit(1);
}

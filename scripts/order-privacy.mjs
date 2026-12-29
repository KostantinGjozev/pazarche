// Клиентът чете своята поръчка с ключа си, а чужда поръчка не се показва.
const base = "http://127.0.0.1:3002/orders";
const order = async () =>
  (
    await fetch(base, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: 2, quantity: 1 }),
    })
  ).json();
const read = async (id, key) =>
  (await fetch(`${base}/${id}`, { headers: key ? { "x-order-key": key } : {} })).status;

const [mine, other] = [await order(), await order()];
const result = {
  "своя поръчка": await read(mine.id, mine.accessKey),
  "чужда поръчка с моя ключ": await read(other.id, mine.accessKey),
  "чужда поръчка без ключ": await read(other.id),
};
console.log(result);
if (Object.values(result).join() !== "200,404,404") process.exit(1);

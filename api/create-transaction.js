const PRODUCTS = {
  1: { name: "Matcha Latte", price: 25000, cat: "minuman" },
  2: { name: "Strawberry Matcha", price: 28000, cat: "minuman" },
  3: { name: "Matcha Caramel", price: 28000, cat: "minuman" },
  6: { name: "Cheesecake Matcha", price: 20000, cat: "dessert" },
  7: { name: "Mille Crepe Matcha", price: 22000, cat: "dessert" },
  8: { name: "Strawberry Matcha Cake", price: 24000, cat: "dessert" },
};
const SIZE = { Regular: 0, Large: 5000 };
const TOPS = { Boba: 5000, "Cheese foam": 6000, "Extra matcha": 5000 };

const IS_PROD = process.env.MIDTRANS_IS_PRODUCTION === "true";
const SNAP_URL = IS_PROD
  ? "https://app.midtrans.com/snap/v1/transactions"
  : "https://app.sandbox.midtrans.com/snap/v1/transactions";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { items, customer } = req.body || {};
    if (!Array.isArray(items) || !items.length)
      return res.status(400).json({ error: "Keranjang kosong" });

    let gross = 0;
    const item_details = items.map((it, idx) => {
      const p = PRODUCTS[Number(it.id)];
      const qty = Math.max(1, Math.min(50, parseInt(it.qty, 10) || 1));
      if (!p) throw new Error("Produk tidak valid");
      let price = p.price;
      let label = p.name;
      if (p.cat === "minuman" && it.opts) {
        price += SIZE[it.opts.size] || 0;
        (it.opts.tops || []).forEach((t) => (price += TOPS[t] || 0));
        label += ` (${[it.opts.size, ...(it.opts.tops || [])].filter(Boolean).join(", ")})`;
      }
      gross += price * qty;
      return { id: `item-${idx}`, price, quantity: qty, name: label.slice(0, 50) };
    });

    const order_id = "DM" + Date.now() + Math.floor(Math.random() * 1000);
    const payload = {
      transaction_details: { order_id, gross_amount: gross },
      item_details,
      customer_details: {
        first_name: String(customer?.nama || "Pelanggan").slice(0, 50),
        phone: String(customer?.hp || "").slice(0, 15),
      },
    };

    const auth = Buffer.from(process.env.MIDTRANS_SERVER_KEY + ":").toString("base64");
    const r = await fetch(SNAP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) return res.status(500).json({ error: data.error_messages?.join(", ") || "Midtrans error" });
    res.status(200).json({ token: data.token, order_id, gross_amount: gross });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

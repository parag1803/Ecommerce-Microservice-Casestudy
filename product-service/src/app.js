import express from "express";
import { getPool } from "./db.js";
import { axiosWithRetry } from "./retry.js";

const app = express();
app.use(express.json());

const INVENTORY_BASE_URL = process.env.INVENTORY_BASE_URL || "http://localhost:5000";

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

async function ensureTables() {
  const pool = await getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sku VARCHAR(255) UNIQUE NOT NULL,
      name VARCHAR(255) NOT NULL,
      price DECIMAL(10,2) NOT NULL DEFAULT 0
    )
  `);
}

// Simple CRUD using inlined SQL for brevity
app.post("/products", async (req, res) => {
  const { sku, name, price } = req.body;
  try {
    const pool = await getPool();
    await pool.execute(
      "INSERT INTO products (sku, name, price) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name), price=VALUES(price)",
      [sku, name, price]
    );
    res.status(201).json({ sku, name, price });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/products", async (_req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT sku, name, price FROM products");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/products/:sku", async (req, res) => {
  const { sku } = req.params;
  try {
    const pool = await getPool();
    const [rows] = await pool.execute("SELECT sku, name, price FROM products WHERE sku = ?", [sku]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    const product = rows[0];
    const inventoryResp = await axiosWithRetry({
      url: `${INVENTORY_BASE_URL}/inventory/${encodeURIComponent(sku)}`,
      method: "GET",
      timeout: 2000,
    });
    product.inventory = inventoryResp.data;
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/products/:sku", async (req, res) => {
  const { sku } = req.params;
  const { name, price } = req.body;
  try {
    const pool = await getPool();
    const [result] = await pool.execute("UPDATE products SET name=?, price=? WHERE sku=?", [name, price, sku]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    res.json({ sku, name, price });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/products/:sku", async (req, res) => {
  const { sku } = req.params;
  try {
    const pool = await getPool();
    await pool.execute("DELETE FROM products WHERE sku=?", [sku]);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

ensureTables().catch((err) => {
  console.error("DB init failed", err);
});

export default app;


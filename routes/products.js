// routes/products.js
const express = require('express');
const pool = require('../db');
const router = express.Router();

/**
 * GET /api/products
 * Query params: ?q=search  ?limit=10 ?offset=0
 */
router.get('/', async (req, res) => {
  try {
    const q = req.query.q ? `%${req.query.q}%` : '%';
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const [rows] = await pool.query(
      `SELECT product_id, sku, name, description, price, stock, created_at FROM products WHERE name LIKE ? OR sku LIKE ? LIMIT ? OFFSET ?`,
      [q, q, limit, offset]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

/**
 * GET /api/products/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

/**
 * POST /api/products
 * Body: { sku, name, description, price, stock }
 */
router.post('/', async (req, res) => {
  try {
    const { sku, name, description, price, stock } = req.body;
    if (!sku || !name || price == null || stock == null) {
      return res.status(400).json({ error: 'sku, name, price and stock are required' });
    }
    const [result] = await pool.query(
      `INSERT INTO products (sku, name, description, price, stock) VALUES (?, ?, ?, ?, ?)`,
      [sku, name, description || null, price, stock]
    );
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'SKU must be unique' });
    res.status(500).json({ error: 'Failed to create product' });
  }
});

/**
 * PUT /api/products/:id
 * Body: fields to update
 */
router.put('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const fields = [];
    const values = [];
    const allowed = ['sku','name','description','price','stock'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields provided to update' });
    values.push(id);
    const sql = `UPDATE products SET ${fields.join(', ')} WHERE product_id = ?`;
    await pool.query(sql, values);
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

/**
 * DELETE /api/products/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [result] = await pool.query('DELETE FROM products WHERE product_id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;

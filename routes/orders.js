// routes/orders.js
const express = require('express');
const pool = require('../db');
const router = express.Router();

/**
 * GET /api/orders
 * optional query ?user_id=
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.query.user_id;
    if (userId) {
      const [rows] = await pool.query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId]);
      return res.json(rows);
    }
    const [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

/**
 * GET /api/orders/:id  -> returns order + items
 */
router.get('/:id', async (req, res) => {
  try {
    const orderId = req.params.id;
    const [[orderRows]] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    if (!orderRows) return res.status(404).json({ error: 'Order not found' });

    const [items] = await pool.query(
      `SELECT oi.order_item_id, oi.product_id, p.name, oi.price_at_purchase, oi.quantity
       FROM order_items oi
       JOIN products p ON p.product_id = oi.product_id
       WHERE oi.order_id = ?`,
      [orderId]
    );

    res.json({ order: orderRows, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

/**
 * POST /api/orders
 * Body:
 * {
 *  user_id: 1,
 *  shipping_address_id: 2,
 *  billing_address_id: 2,
 *  items: [{ product_id: 1, quantity: 2 }, ...]
 * }
 */
router.post('/', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { user_id, shipping_address_id, billing_address_id, items } = req.body;
    if (!user_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'user_id and items are required' });
    }

    await conn.beginTransaction();

    // Calculate total and validate stock; fetch latest price
    let total = 0;
    for (const it of items) {
      const [prodRows] = await conn.query('SELECT price, stock FROM products WHERE product_id = ? FOR UPDATE', [it.product_id]);
      if (prodRows.length === 0) throw { code: 400, message: `Product ${it.product_id} not found` };
      const product = prodRows[0];
      if (product.stock < it.quantity) throw { code: 400, message: `Insufficient stock for product ${it.product_id}` };
      total += Number(product.price) * Number(it.quantity);
    }

    // Insert order
    const [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, shipping_address_id, billing_address_id, total_amount, status) VALUES (?, ?, ?, ?, 'pending')`,
      [user_id, shipping_address_id || null, billing_address_id || null, total]
    );
    const orderId = orderResult.insertId;

    // Insert items and decrement stock
    for (const it of items) {
      const [prodRows2] = await conn.query('SELECT price, stock FROM products WHERE product_id = ? FOR UPDATE', [it.product_id]);
      const product = prodRows2[0];
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, price_at_purchase, quantity) VALUES (?, ?, ?, ?)`,
        [orderId, it.product_id, product.price, it.quantity]
      );
      await conn.query('UPDATE products SET stock = stock - ? WHERE product_id = ?', [it.quantity, it.product_id]);
    }

    await conn.commit();

    // Return created order basic
    const [[createdOrder]] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    res.status(201).json({ order: createdOrder });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    if (err.code === 400) return res.status(400).json({ error: err.message || 'Bad Request' });
    res.status(500).json({ error: 'Failed to create order' });
  } finally {
    conn.release();
  }
});

/**
 * PUT /api/orders/:id
 * Example: update status only
 * Body: { status: 'shipped' }
 */
router.put('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const allowed = ['status'];
    const fields = [];
    const values = [];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No updatable fields provided' });
    values.push(id);
    await pool.query(`UPDATE orders SET ${fields.join(', ')} WHERE order_id = ?`, values);
    const [rows] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

/**
 * DELETE /api/orders/:id
 * Caution: this will delete order and its items (FK cascade)
 */
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [result] = await pool.query('DELETE FROM orders WHERE order_id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

module.exports = router;

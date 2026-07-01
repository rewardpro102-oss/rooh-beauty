const express = require('express');
const path = require('path');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const excelLog = require('../utils/excelLog');
const { generateReceipt, receiptPath } = require('../utils/receipt');

const router = express.Router();

function generateOrderNumber() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RB-${stamp}-${rand}`;
}

// Place a new order (must be logged in). Every order is: saved to SQLite,
// appended as a row to data/orders.xlsx, and turned into a PDF receipt.
router.post('/', requireAuth, async (req, res) => {
  try {
    const { items, address, paymentMethod } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    if (!address || !address.line1 || !address.city || !address.pincode) {
      return res.status(400).json({ error: 'Please select a valid delivery address.' });
    }

    // Recompute totals from the items sent (defends against a tampered subtotal in the request).
    const cleanItems = items.map(i => ({
      productId: String(i.productId || ''),
      name: String(i.name || 'Product').slice(0, 200),
      price: Math.max(0, Number(i.price) || 0),
      qty: Math.max(1, Math.floor(Number(i.qty) || 1)),
    }));
    const subtotal = cleanItems.reduce((s, i) => s + i.price * i.qty, 0);
    const delivery = subtotal >= 999 ? 0 : 60;
    const total = subtotal + delivery;

    let orderNumber = generateOrderNumber();
    // Ensure uniqueness in the unlikely event of a collision.
    while (db.prepare('SELECT id FROM orders WHERE order_number = ?').get(orderNumber)) {
      orderNumber = generateOrderNumber();
    }

    const createdAt = Date.now();
    const pm = paymentMethod === 'cod' ? 'cod' : 'card';

    db.prepare(`
      INSERT INTO orders (order_number, user_id, user_identifier, user_name, items_json, subtotal, delivery, total, payment_method, address_json, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'placed', ?)
    `).run(
      orderNumber, req.user.uid, req.user.identifier, req.user.name,
      JSON.stringify(cleanItems), subtotal, delivery, total, pm, JSON.stringify(address), createdAt
    );

    const order = {
      orderNumber, userId: req.user.uid, userIdentifier: req.user.identifier, userName: req.user.name,
      items: cleanItems, subtotal, delivery, total, paymentMethod: pm, address, status: 'placed', createdAt,
    };

    // Fire off Excel append + PDF receipt (both awaited so the response confirms they exist).
    await excelLog.appendOrder(order);
    await generateReceipt(order);

    res.status(201).json({ order, receiptUrl: `/api/orders/${orderNumber}/receipt` });
  } catch (err) {
    console.error('Order placement error:', err);
    res.status(500).json({ error: 'Could not place your order. Please try again.' });
  }
});

// List the logged-in user's own orders.
router.get('/mine', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.uid);
  const orders = rows.map(r => ({
    orderNumber: r.order_number,
    items: JSON.parse(r.items_json),
    subtotal: r.subtotal, delivery: r.delivery, total: r.total,
    paymentMethod: r.payment_method, address: JSON.parse(r.address_json),
    status: r.status, createdAt: r.created_at,
  }));
  res.json({ orders });
});

// Download the PDF receipt — owner or admin only.
router.get('/:orderNumber/receipt', (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(req.params.orderNumber);
  if (!row) return res.status(404).json({ error: 'Order not found.' });

  const isOwner = req.user && req.user.uid === row.user_id;
  const isAdmin = req.header('x-admin-key') && req.header('x-admin-key') === process.env.ADMIN_KEY;
  if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Not authorized to view this receipt.' });

  const file = receiptPath(row.order_number);
  res.download(file, `${row.order_number}-receipt.pdf`);
});

// ---- Admin ----

// List every order (admin only) — used to power an Orders tab in the admin panel.
router.get('/admin/all', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
  const orders = rows.map(r => ({
    orderNumber: r.order_number, userName: r.user_name, userIdentifier: r.user_identifier,
    items: JSON.parse(r.items_json), subtotal: r.subtotal, delivery: r.delivery, total: r.total,
    paymentMethod: r.payment_method, address: JSON.parse(r.address_json),
    status: r.status, createdAt: r.created_at,
  }));
  res.json({ orders });
});

// Download the master Excel file of every order ever placed (admin only).
router.get('/admin/export', requireAdmin, (req, res) => {
  res.download(excelLog.getFilePath(), 'rooh-beauty-orders.xlsx');
});

module.exports = router;

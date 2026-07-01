// db.js — single SQLite database for users + orders.
// SQLite (via better-sqlite3) comfortably handles many thousands of users and
// orders for a store like this, with no separate database server to run.
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'rooh.db'));
db.pragma('journal_mode = WAL'); // safe for many simultaneous requests

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  identifier TEXT UNIQUE NOT NULL,   -- email or phone, lowercased/normalized
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL,
  user_identifier TEXT NOT NULL,
  user_name TEXT NOT NULL,
  items_json TEXT NOT NULL,
  subtotal REAL NOT NULL,
  delivery REAL NOT NULL,
  total REAL NOT NULL,
  payment_method TEXT NOT NULL,
  address_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed',
  created_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
`);

module.exports = db;

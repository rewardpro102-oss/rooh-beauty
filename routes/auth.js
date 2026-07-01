const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');

const router = express.Router();

// Slow down brute-force login/signup attempts.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

function normalizeIdentifier(raw) {
  if (!raw) return '';
  const v = raw.trim().toLowerCase();
  // If it looks like a 10-digit phone number, keep only digits.
  const digits = v.replace(/\D/g, '');
  if (/^\d{10}$/.test(digits)) return digits;
  return v;
}

function isValidIdentifier(raw) {
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const digits = raw.replace(/\D/g, '');
  return emailRe.test(raw) || /^\d{10}$/.test(digits);
}

router.post('/signup', authLimiter, async (req, res) => {
  try {
    const { name, identifier, password } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (!identifier || !isValidIdentifier(String(identifier).trim())) {
      return res.status(400).json({ error: 'Enter a valid email or 10-digit mobile number.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const id = normalizeIdentifier(String(identifier));
    const existing = db.prepare('SELECT id FROM users WHERE identifier = ?').get(id);
    if (existing) {
      return res.status(409).json({ error: 'This email/number is already registered. Please login.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const createdAt = Date.now();
    const info = db.prepare(
      'INSERT INTO users (identifier, name, password_hash, created_at) VALUES (?, ?, ?, ?)'
    ).run(id, name.trim(), passwordHash, createdAt);

    const user = { id: info.lastInsertRowid, identifier: id, name: name.trim() };
    const token = signToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ user });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter your email/mobile and password.' });
    }
    const id = normalizeIdentifier(String(identifier));
    const row = db.prepare('SELECT * FROM users WHERE identifier = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Account not found. Please sign up first.' });

    const ok = await bcrypt.compare(String(password), row.password_hash);
    if (!ok) return res.status(401).json({ error: 'Incorrect password.' });

    const user = { id: row.id, identifier: row.identifier, name: row.name };
    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: { id: req.user.uid, identifier: req.user.identifier, name: req.user.name } });
});

module.exports = router;

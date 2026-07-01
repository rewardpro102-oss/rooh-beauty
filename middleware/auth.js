const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'rooh_token';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function signToken(user) {
  return jwt.sign(
    { uid: user.id, identifier: user.identifier, name: user.name },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

// Attaches req.user if a valid session cookie is present; does not block the request.
function attachUser(req, res, next) {
  const token = req.cookies ? req.cookies[COOKIE_NAME] : null;
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      req.user = null;
    }
  }
  next();
}

// Blocks the request unless logged in.
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  next();
}

// Blocks the request unless the correct admin key is sent, either as the
// x-admin-key header (used by fetch calls) or a ?x-admin-key= query param
// (needed for plain <a href download> links, which can't set headers).
function requireAdmin(req, res, next) {
  const key = req.header('x-admin-key') || req.query['x-admin-key'];
  if (!key || key !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Invalid or missing admin key.' });
  }
  next();
}

module.exports = { COOKIE_NAME, signToken, setAuthCookie, clearAuthCookie, attachUser, requireAuth, requireAdmin };

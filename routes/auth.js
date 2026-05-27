const express = require('express');
const bcrypt = require('bcryptjs');
const path = require('path');
const router = express.Router();

// ── Mock user store (replace with DB in production) ──
// Password: "Admin@1234" (bcrypt hash)
const USERS = [
  {
    id: 1,
    username: 'admin',
    // bcrypt hash of "Admin@1234"
    passwordHash: "$2b$12$gwiUKg6GP1WKtsEXVmztLuoIvbM2GA02RZlP52IZ4Nuoj0lsnVuYq",
    role: 'admin',
    name: 'Krishna Kamble',
  },
];

// ── Rate limiting (simple in-memory; use Redis in production) ──
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

function isLockedOut(ip) {
  const record = loginAttempts.get(ip);
  if (!record) return false;
  if (record.count >= MAX_ATTEMPTS) {
    if (Date.now() - record.firstAttempt < LOCKOUT_MS) return true;
    loginAttempts.delete(ip); // Lockout expired
  }
  return false;
}

function recordAttempt(ip) {
  const record = loginAttempts.get(ip) || { count: 0, firstAttempt: Date.now() };
  record.count += 1;
  loginAttempts.set(ip, record);
}

function clearAttempts(ip) {
  loginAttempts.delete(ip);
}

// ── GET / → redirect based on auth ──
router.get('/', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.redirect('/login');
});

// ── GET /login ──
router.get('/login', (req, res) => {
  if (req.session && req.session.userId) return res.redirect('/dashboard');
  res.sendFile(path.join(__dirname, '../views/login.html'));
});

// ── POST /login ──
router.post('/login', async (req, res) => {
  const ip = req.ip;
  const { username, password } = req.body;

  // Check lockout
  if (isLockedOut(ip)) {
    return res.status(429).json({
      error: 'Too many failed attempts. Try again in 15 minutes.',
    });
  }

  // Validate input
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  // Find user (timing-safe comparison)
  const user = USERS.find(u => u.username === username.toLowerCase().trim());

  // Always run bcrypt even if user not found (prevents timing attacks)
  const dummyHash = '$2a$12$invalidhashfortimingsafety000000000000000000000000000';
  const hashToCompare = user ? user.passwordHash : dummyHash;

  let passwordMatch = false;
  try {
    passwordMatch = await bcrypt.compare(password, hashToCompare);
  } catch (e) {
    return res.status(500).json({ error: 'Authentication error.' });
  }

  if (!user || !passwordMatch) {
    recordAttempt(ip);
    const remaining = MAX_ATTEMPTS - (loginAttempts.get(ip)?.count || 0);
    return res.status(401).json({
      error: `Invalid credentials. ${remaining} attempt(s) remaining.`,
    });
  }

  // Success — regenerate session to prevent fixation
  clearAttempts(ip);
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: 'Session error.' });
    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.role = user.role;
    req.session.name = user.name;
    res.json({ success: true, redirect: '/dashboard' });
  });
});

// ── POST /logout ──
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'Logout failed.' });
    res.clearCookie('connect.sid');
    res.json({ success: true, redirect: '/login' });
  });
});

module.exports = router;

const express = require('express');
const path = require('path');
const router = express.Router();

// ── Auth Guard Middleware ──
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  res.redirect('/login');
}

// ── GET /dashboard ──
router.get('/', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../views/dashboard.html'));
});

// ── GET /dashboard/api/user — returns session data as JSON ──
router.get('/api/user', requireAuth, (req, res) => {
  res.json({
    name: req.session.name,
    username: req.session.username,
    role: req.session.role,
  });
});

module.exports = router;

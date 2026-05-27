const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Security Middleware (Helmet sets secure HTTP headers) ──
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
    },
  },
}));

// ── Logging ──
app.use(morgan('combined'));

// ── Body Parsing ──
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ── Session (secure cookie settings for production) ──
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                               // Prevent JS access to cookie
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    maxAge: 1000 * 60 * 30,                        // 30 minute session
    sameSite: 'strict',
  },
}));

// ── Static Files ──
app.use(express.static(path.join(__dirname, 'public')));

// ── View Engine ──
app.set('view engine', 'html');
app.engine('html', (filePath, options, callback) => {
  const fs = require('fs');
  fs.readFile(filePath, (err, content) => {
    if (err) return callback(err);
    let rendered = content.toString();
    Object.keys(options).forEach(key => {
      rendered = rendered.replace(new RegExp(`{{${key}}}`, 'g'), options[key] || '');
    });
    return callback(null, rendered);
  });
});
app.set('views', path.join(__dirname, 'views'));

// ── Routes ──
app.use('/', authRoutes);
app.use('/dashboard', dashboardRoutes);

// ── Health Check (for ALB / CodeDeploy) ──
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// ── 404 Handler ──
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'views', '404.html'));
});

// ── Error Handler ──
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`✅ Secure Cloud App running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;

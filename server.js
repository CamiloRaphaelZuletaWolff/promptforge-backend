require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { initDatabase } = require('./db');
const imageRoutes = require('./routes/imageRoutes');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Allowed origins — extend via ALLOWED_ORIGINS env var in production
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:5173', 'http://localhost:4173'];

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow same-origin or requests without origin (mobile, Postman)
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin not allowed — ${origin}`));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));

// ── Rate limiter (generation route only) ─────────────────────────────────────
const generateLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Por favor, intenta de nuevo más tarde.' },
  handler: (req, res, _next, options) => {
    console.warn(`[rate-limit] IP bloqueada: ${req.ip}`);
    res.status(429).json(options.message);
  },
});

app.use('/v1/generador-imagen', generateLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/v1/auth', authRoutes);
app.use('/v1', imageRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

// ── Startup ───────────────────────────────────────────────────────────────────
const start = async () => {
  try {
    await initDatabase();
    app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
  } catch (err) {
    console.error('[startup] Failed to initialize:', err.message);
    process.exit(1);
  }
};

start();


require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { initDatabase } = require('./db');
const imageRoutes = require('./routes/imageRoutes');
const authRoutes = require('./routes/auth');

// ── Initialize SQLite database ───────────────────────────────────────────────
initDatabase();

// ── Image cleanup cron job (every 6 hours) ──────────────────────────────────
const IMAGES_DIR = path.join(process.cwd(), 'public', 'images');
const MAX_AGE_HOURS = Number(process.env.IMAGE_MAX_AGE_HOURS) || 24;

const cleanOldImages = () => {
  if (!fs.existsSync(IMAGES_DIR)) return;
  const now = Date.now();
  let removed = 0;
  try {
    for (const file of fs.readdirSync(IMAGES_DIR)) {
      const filePath = path.join(IMAGES_DIR, file);
      const { mtimeMs } = fs.statSync(filePath);
      const ageHours = (now - mtimeMs) / (1000 * 60 * 60);
      if (ageHours > MAX_AGE_HOURS) {
        fs.unlinkSync(filePath);
        removed++;
      }
    }
    if (removed > 0) console.log(`[cron] Cleaned ${removed} image(s) older than ${MAX_AGE_HOURS}h`);
  } catch (err) {
    console.error('[cron] Cleanup error:', err.message);
  }
};

// Run at startup once, then every 6 hours
cleanOldImages();
cron.schedule('0 */6 * * *', cleanOldImages);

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
    allowedHeaders: ['Content-Type'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use('/public', express.static('public'));

// ── Rate limiter (solo rutas de generación) ───────────────────────────────────
const generateLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max: Number(process.env.RATE_LIMIT_MAX) || 20,                         // 20 req / ventana
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Por favor, intenta de nuevo más tarde.' },
  handler: (req, res, _next, options) => {
    console.warn(`[rate-limit] IP bloqueada: ${req.ip}`);
    res.status(429).json(options.message);
  },
});

app.use('/v1/generador-imagen', generateLimiter);

// Routes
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

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));


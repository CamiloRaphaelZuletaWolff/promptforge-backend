const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Set DB_SSL=true when connecting to RDS or any TLS-enabled Postgres instance.
  // For hardened production use, replace rejectUnauthorized with the RDS CA bundle.
  ...(process.env.DB_SSL === 'true' && { ssl: { rejectUnauthorized: false } }),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected pool error:', err.message);
});

// ── Schema ────────────────────────────────────────────────────────────────────

const initDatabase = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      email       TEXT UNIQUE NOT NULL,
      password    TEXT NOT NULL,
      credits     INTEGER NOT NULL DEFAULT 20,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS image_generations (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prompt      TEXT NOT NULL,
      image_url   TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_generations_user_id ON image_generations(user_id);
  `);

  console.log('[db] PostgreSQL schema ready');
};

// ── User helpers ──────────────────────────────────────────────────────────────

const getUserById = async (id) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] ?? null;
};

const getUserByEmail = async (email) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] ?? null;
};

const createUser = async ({ id, email, password, credits = 20 }) => {
  await pool.query(
    'INSERT INTO users (id, email, password, credits) VALUES ($1, $2, $3, $4)',
    [id, email, password, credits]
  );
};

const getUserCredits = async (userId) => {
  const { rows } = await pool.query('SELECT credits FROM users WHERE id = $1', [userId]);
  return rows[0] ? rows[0].credits : null;
};

// Atomically deducts `amount` credits only if the user has enough.
// Returns true when the deduction succeeded, false on insufficient credits.
const deductCredits = async (userId, amount = 1) => {
  const { rowCount } = await pool.query(
    'UPDATE users SET credits = credits - $1 WHERE id = $2 AND credits >= $1',
    [amount, userId]
  );
  return rowCount > 0;
};

// ── Generation helpers ────────────────────────────────────────────────────────

const saveGeneration = async ({ id, userId, prompt, imageUrl }) => {
  await pool.query(
    'INSERT INTO image_generations (id, user_id, prompt, image_url) VALUES ($1, $2, $3, $4)',
    [id, userId, prompt, imageUrl]
  );
};

const getGenerationsByUser = async (userId, limit = 20) => {
  const { rows } = await pool.query(
    'SELECT * FROM image_generations WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  return rows;
};

module.exports = {
  pool,
  initDatabase,
  getUserById,
  getUserByEmail,
  createUser,
  getUserCredits,
  deductCredits,
  saveGeneration,
  getGenerationsByUser,
};

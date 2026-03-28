const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'app.db');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// Single shared connection — better-sqlite3 is synchronous and thread-safe
const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Schema ────────────────────────────────────────────────────────────────────

const initDatabase = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      email       TEXT UNIQUE NOT NULL,
      password    TEXT NOT NULL,
      credits     INTEGER NOT NULL DEFAULT 20,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS image_generations (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prompt      TEXT NOT NULL,
      image_url   TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_generations_user_id ON image_generations(user_id);
  `);

  console.log('[db] SQLite initialized at', DB_PATH);
};

// ── User helpers ──────────────────────────────────────────────────────────────

const getUserById = (id) =>
  db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;

const getUserByEmail = (email) =>
  db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;

const createUser = ({ id, email, password, credits = 20 }) =>
  db
    .prepare(
      'INSERT INTO users (id, email, password, credits) VALUES (?, ?, ?, ?)'
    )
    .run(id, email, password, credits);

const getUserCredits = (userId) => {
  const row = db.prepare('SELECT credits FROM users WHERE id = ?').get(userId);
  return row ? row.credits : null;
};

const deductCredits = (userId, amount = 1) =>
  db
    .prepare('UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?')
    .run(amount, userId, amount);

// ── Generation helpers ────────────────────────────────────────────────────────

const saveGeneration = ({ id, userId, prompt, imageUrl }) =>
  db
    .prepare(
      'INSERT INTO image_generations (id, user_id, prompt, image_url) VALUES (?, ?, ?, ?)'
    )
    .run(id, userId, prompt, imageUrl);

const getGenerationsByUser = (userId, limit = 20) =>
  db
    .prepare(
      'SELECT * FROM image_generations WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
    )
    .all(userId, limit);

module.exports = {
  db,
  initDatabase,
  getUserById,
  getUserByEmail,
  createUser,
  getUserCredits,
  deductCredits,
  saveGeneration,
  getGenerationsByUser,
};

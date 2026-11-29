'use strict';
// Base de datos SQLite integrada en Node (node:sqlite). Todas las consultas usan
// parámetros (?), nunca texto concatenado, para evitar inyección SQL.
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const cfg = require('./config');

function open(file, schema) {
  const raw = new DatabaseSync(path.join(cfg.DATA_DIR, file));
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  raw.exec(schema);
  const cache = new Map();
  const q = (sql) => {
    let s = cache.get(sql);
    if (!s) { s = raw.prepare(sql); cache.set(sql, s); }
    return s;
  };
  // Transacción atómica: o se aplican todos los cambios o ninguno.
  const tx = (fn) => {
    raw.exec('BEGIN IMMEDIATE');
    try { const r = fn(); raw.exec('COMMIT'); return r; }
    catch (e) { try { raw.exec('ROLLBACK'); } catch { /* ya revertida */ } throw e; }
  };
  return { raw, q, tx, close: () => raw.close() };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'usuario' CHECK (role IN ('usuario','admin')),
  balance_cents INTEGER NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  ml_total INTEGER NOT NULL DEFAULT 0,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  totp_secret_enc TEXT,
  totp_pending_enc TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  totp_last_step INTEGER,
  is_test INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  auth_time INTEGER NOT NULL,
  pending_2fa INTEGER NOT NULL DEFAULT 0,
  ip TEXT, ua TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL, last4 TEXT NOT NULL,
  exp_month INTEGER NOT NULL, exp_year INTEGER NOT NULL,
  holder TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('recarga','compra','reembolso','ajuste')),
  amount_cents INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  ref TEXT, description TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_user ON ledger(user_id, created_at);
CREATE TABLE IF NOT EXISTS recharges (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  idem_key TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  card_id INTEGER,
  status TEXT NOT NULL,
  reason TEXT, processor_ref TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, idem_key)
);
CREATE TABLE IF NOT EXISTS dispensers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL, location TEXT NOT NULL,
  level_main REAL NOT NULL, level_sec REAL NOT NULL, temp REAL NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0, ml_total INTEGER NOT NULL DEFAULT 0,
  low_alert INTEGER NOT NULL DEFAULT 0, last_seen INTEGER
);
CREATE TABLE IF NOT EXISTS pairing_codes (
  code_hash TEXT PRIMARY KEY,
  dispenser_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  reserved_by INTEGER,
  used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  dispenser_id TEXT NOT NULL,
  ml INTEGER NOT NULL, price_cents INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pagado','dispensando','completado','reembolsado')),
  dispensed_ml INTEGER NOT NULL DEFAULT 0,
  real_ml INTEGER, pulses INTEGER, fail_reason TEXT,
  idem_key TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  UNIQUE (user_id, idem_key)
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  user_id INTEGER,
  event TEXT NOT NULL, detail TEXT,
  ip TEXT, ua TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_user ON audit(user_id, created_at);
-- Visitas del proveedor de agua: por aviso de nivel bajo o programadas cada semana.
-- Estados: enviado → confirmado (en camino) → en_sitio (rellenando, dispensador en mantenimiento) → reabastecido
DROP TABLE IF EXISTS supplier_alerts;
CREATE TABLE IF NOT EXISTS supplier_visits (
  id INTEGER PRIMARY KEY,
  dispenser_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('aviso','programada','adelantada')),
  level REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('enviado','confirmado','en_sitio','reabastecido')),
  message TEXT NOT NULL,
  reply TEXT,
  created_at INTEGER NOT NULL, ack_at INTEGER, eta_at INTEGER, arrived_at INTEGER, fill_at INTEGER, done_at INTEGER
);
CREATE INDEX IF NOT EXISTS supplier_visits_disp ON supplier_visits(dispenser_id, created_at);
`;

const db = open('aquavida.db', SCHEMA);
module.exports = { db, open };

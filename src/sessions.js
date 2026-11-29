'use strict';
// Sesiones del lado del servidor. La cookie sólo guarda un identificador aleatorio;
// en la base de datos se guarda su hash (si alguien copia la base, no puede usar las sesiones).
const cfg = require('./config');
const { db } = require('./db');
const sec = require('./security');

const COOKIE = 'av_sid';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k && !(k in out)) out[k] = part.slice(i + 1).trim();
  }
  return out;
}
function setCookie(res, value, maxAgeSec) {
  const parts = [`${COOKIE}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSec}`];
  if (cfg.PRODUCTION) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}
const ua = (req) => String(req.get('user-agent') || '').slice(0, 200);

function createSession(req, res, userId, { pending2fa = false } = {}) {
  const id = sec.tok(32); const now = Date.now();
  db.q(`INSERT INTO sessions(id_hash,user_id,csrf,created_at,last_seen,auth_time,pending_2fa,ip,ua)
        VALUES(?,?,?,?,?,?,?,?,?)`).run(sec.sha256(id), userId, sec.tok(32), now, now, pending2fa ? 0 : now, pending2fa ? 1 : 0, req.ip, ua(req));
  setCookie(res, id, Math.floor(cfg.SESSION_ABS_MS / 1000));
}
function destroySession(req, res) {
  if (req.session) db.q('DELETE FROM sessions WHERE id_hash = ?').run(req.session.id_hash);
  req.session = null; req.user = null;
  setCookie(res, '', 0);
}

function loadSession(req, res, next) {
  req.session = null; req.user = null;
  const id = parseCookies(req.headers.cookie)[COOKIE];
  if (id && /^[A-Za-z0-9_-]{43}$/.test(id)) {
    const s = db.q('SELECT * FROM sessions WHERE id_hash = ?').get(sec.sha256(id));
    const now = Date.now();
    if (s) {
      const dead = now - s.created_at > cfg.SESSION_ABS_MS || now - s.last_seen > cfg.SESSION_IDLE_MS ||
        (s.pending_2fa && now - s.created_at > cfg.PENDING_2FA_MS);
      if (dead) { db.q('DELETE FROM sessions WHERE id_hash = ?').run(s.id_hash); setCookie(res, '', 0); }
      else {
        if (now - s.last_seen > 30e3) db.q('UPDATE sessions SET last_seen = ? WHERE id_hash = ?').run(now, s.id_hash);
        req.session = s;
        if (!s.pending_2fa) req.user = db.q('SELECT * FROM users WHERE id = ?').get(s.user_id) || null;
      }
    }
  }
  next();
}

// Bloquea peticiones que cambian datos si vienen de otro sitio (CSRF) o no son JSON.
function originGuard(req, res, next) {
  if (SAFE.has(req.method)) return next();
  const origin = req.get('origin');
  const site = req.get('sec-fetch-site');
  if (origin ? origin !== cfg.APP_ORIGIN : (site && site !== 'same-origin')) {
    return res.status(403).json({ error: 'Solicitud bloqueada: origen no permitido.' });
  }
  if (req.method !== 'DELETE' && !req.is('application/json')) return res.status(415).json({ error: 'Formato no admitido.' });
  next();
}
function requireCsrf(req, res, next) {
  if (SAFE.has(req.method)) return next();
  if (!req.session || !sec.safeEqual(req.get('x-csrf-token') || '', req.session.csrf)) {
    return res.status(403).json({ error: 'Tu sesión cambió. Recarga la página.' });
  }
  next();
}
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(404).json({ error: 'No encontrado' });
  next();
}
function requireRecentAuth(req, res, next) {
  if (Date.now() - req.session.auth_time > cfg.REAUTH_MS) {
    return res.status(403).json({ error: 'Por seguridad, confirma tu contraseña.', code: 'reauth' });
  }
  next();
}

function audit(req, userId, event, detail = null) {
  db.q('INSERT INTO audit(user_id,event,detail,ip,ua,created_at) VALUES(?,?,?,?,?,?)')
    .run(userId ?? null, event, detail, req ? req.ip : null, req ? ua(req) : null, Date.now());
}

module.exports = { createSession, destroySession, loadSession, originGuard, requireCsrf, requireAuth, requireAdmin, requireRecentAuth, audit };

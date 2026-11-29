'use strict';
/*
  BÓVEDA DE PAGOS SIMULADA (procesador en modo de prueba)
  ------------------------------------------------------
  Imita a una pasarela real (AZUL, CardNet, etc.):
  - Corre en OTRO origen (puerto 4100) y tiene su PROPIA base de datos.
  - Los campos de la tarjeta se escriben dentro de un iframe servido por la bóveda,
    así la plataforma AquaVida nunca recibe ni guarda el número completo ni el CVC.
  - La plataforma sólo recibe un token (tok_…), la marca y los últimos 4 dígitos.
  - SOLO acepta tarjetas de prueba. Cualquier tarjeta real se rechaza.
  En producción esta pieza se sustituye por la pasarela certificada PCI DSS del banco.
*/
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const cfg = require('./config');
const { open } = require('./db');
const sec = require('./security');

const V = open('boveda.db', `
CREATE TABLE IF NOT EXISTS setup_intents (
  id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL UNIQUE, customer TEXT NOT NULL,
  expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tokens (
  token TEXT PRIMARY KEY, customer TEXT NOT NULL, pan_enc TEXT NOT NULL,
  brand TEXT NOT NULL, last4 TEXT NOT NULL, exp_month INTEGER NOT NULL, exp_year INTEGER NOT NULL,
  holder TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS charges (
  id TEXT PRIMARY KEY, idem_key TEXT NOT NULL UNIQUE, token TEXT NOT NULL, customer TEXT NOT NULL,
  amount INTEGER NOT NULL, status TEXT NOT NULL, reason TEXT, created_at INTEGER NOT NULL
);`);

// Tarjetas de prueba (mismos números que usan las pasarelas en sus entornos sandbox).
const TEST_CARDS = {
  '4242424242424242': { brand: 'Visa', outcome: 'aprobada' },
  '5555555555554444': { brand: 'Mastercard', outcome: 'aprobada' },
  '4000000000000002': { brand: 'Visa', outcome: 'rechazada' },
  '4000000000009995': { brand: 'Visa', outcome: 'fondos_insuficientes' },
};

function luhn(n) {
  let sum = 0, alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = n.charCodeAt(i) - 48;
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
}
function expired(month, year) {
  const now = new Date();
  return year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
}

function storeToken({ customer, number, expMonth, expYear, holder }) {
  const card = TEST_CARDS[number];
  const row = {
    token: 'tok_' + sec.tok(18), customer: String(customer), brand: card.brand, last4: number.slice(-4),
    exp_month: expMonth, exp_year: expYear, holder, created_at: Date.now(),
  };
  V.q(`INSERT INTO tokens(token,customer,pan_enc,brand,last4,exp_month,exp_year,holder,created_at)
       VALUES(?,?,?,?,?,?,?,?,?)`).run(row.token, row.customer, sec.encrypt(cfg.secrets.vaultKey, number),
    row.brand, row.last4, row.exp_month, row.exp_year, row.holder, row.created_at);
  return row;
}
const publicToken = (t) => ({ token: t.token, customer: t.customer, brand: t.brand, last4: t.last4,
  exp_month: t.exp_month, exp_year: t.exp_year, holder: t.holder, created_at: t.created_at });

function requireApiKey(req, res, next) {
  const h = req.get('authorization') || '';
  const key = h.startsWith('Bearer ') ? h.slice(7) : '';
  // Las llamadas servidor-a-servidor nunca traen cabecera Origin; un navegador sí.
  if (req.get('origin') || !sec.safeEqual(key, cfg.secrets.vaultApiKey)) return res.status(401).json({ error: 'No autorizado' });
  next();
}

function createVaultApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  const allowedHosts = new Set([new URL(cfg.VAULT_ORIGIN).host, `127.0.0.1:${cfg.VAULT_PORT}`]);
  app.use((req, res, next) => (allowedHosts.has(req.headers.host) ? next() : res.status(421).end()));
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: {
      defaultSrc: ["'none'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], connectSrc: ["'self'"],
      imgSrc: ["'self'"], formAction: ["'none'"], baseUri: ["'none'"],
      frameAncestors: [cfg.APP_ORIGIN], // sólo AquaVida puede incrustar el formulario
    } },
    frameguard: false,
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: cfg.PRODUCTION ? { maxAge: 31536000, includeSubDomains: true } : false,
  }));
  app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  const PUB = path.join(cfg.ROOT, 'boveda-publica');
  const template = fs.readFileSync(path.join(PUB, 'fields.html'), 'utf8');
  const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  app.get('/fields', (req, res) => res.type('html').send(template.replace('{{APP_ORIGIN}}', escAttr(cfg.APP_ORIGIN))));
  app.use('/static', express.static(PUB, { index: false }));

  // ---- Desde el iframe del navegador ----
  const tokenizeLimiter = rateLimit({ windowMs: 10 * 60e3, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'Demasiados intentos. Espera unos minutos.' } });
  app.post('/tokenize', tokenizeLimiter, express.json({ limit: '2kb' }), (req, res) => {
    if (req.get('origin') !== cfg.VAULT_ORIGIN) return res.status(403).json({ error: 'Origen no permitido.' });
    const b = req.body ?? {};
    const si = V.q('SELECT * FROM setup_intents WHERE secret_hash = ?').get(sec.sha256(String(b.client_secret || '')));
    if (!si || si.used || si.expires_at < Date.now()) return res.status(403).json({ error: 'El formulario venció. Ciérralo y vuelve a abrirlo.' });

    const number = String(b.number || '').replace(/[\s-]/g, '');
    const holder = String(b.holder || '').trim().replace(/\s+/g, ' ');
    const m = Number(b.exp_month); let y = Number(b.exp_year); if (y < 100) y += 2000;
    if (!/^[\p{L}][\p{L}\s.'-]{1,59}$/u.test(holder)) return res.status(422).json({ error: 'Escribe el nombre como aparece en la tarjeta.' });
    if (!/^\d{12,19}$/.test(number) || !luhn(number)) return res.status(422).json({ error: 'El número de tarjeta no es válido.' });
    if (!TEST_CARDS[number]) return res.status(422).json({ error: 'Modo de prueba: sólo se aceptan tarjetas de prueba. Nunca escribas una tarjeta real aquí.' });
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y > new Date().getFullYear() + 20 || expired(m, y)) {
      return res.status(422).json({ error: 'La fecha de vencimiento no es válida.' });
    }
    if (!/^\d{3,4}$/.test(String(b.cvc || ''))) return res.status(422).json({ error: 'El CVC debe tener 3 o 4 dígitos.' });
    // El CVC sólo se valida; nunca se guarda.

    const used = V.q('UPDATE setup_intents SET used = 1 WHERE id = ? AND used = 0').run(si.id);
    if (used.changes !== 1) return res.status(403).json({ error: 'El formulario ya se usó. Ábrelo de nuevo.' });
    const t = storeToken({ customer: si.customer, number, expMonth: m, expYear: y, holder });
    res.status(201).json({ token: t.token, brand: t.brand, last4: t.last4, exp_month: t.exp_month, exp_year: t.exp_year });
  });

  // ---- Servidor a servidor (sólo AquaVida, con su llave secreta) ----
  app.post('/v1/setup_intents', requireApiKey, express.json({ limit: '1kb' }), (req, res) => {
    const customer = String(req.body?.customer || '');
    if (!/^\d{1,12}$/.test(customer)) return res.status(400).json({ error: 'Cliente inválido' });
    const id = 'seti_' + sec.tok(12); const secret = sec.tok(32);
    V.q('INSERT INTO setup_intents(id,secret_hash,customer,expires_at) VALUES(?,?,?,?)').run(id, sec.sha256(secret), customer, Date.now() + 15 * 60e3);
    res.status(201).json({ id, client_secret: secret });
  });
  app.get('/v1/tokens/:token', requireApiKey, (req, res) => {
    const t = V.q('SELECT * FROM tokens WHERE token = ?').get(req.params.token);
    if (!t) return res.status(404).json({ error: 'Token no encontrado' });
    res.json(publicToken(t));
  });
  app.delete('/v1/tokens/:token', requireApiKey, (req, res) => {
    V.q('DELETE FROM tokens WHERE token = ?').run(req.params.token);
    res.status(204).end();
  });
  app.post('/v1/charges', requireApiKey, express.json({ limit: '1kb' }), (req, res) => {
    const { token, customer, amount, idempotency_key: idem } = req.body ?? {};
    if (!Number.isInteger(amount) || amount < 100 || amount > 1000000 || typeof idem !== 'string' || idem.length > 80) {
      return res.status(400).json({ error: 'Cargo inválido' });
    }
    const prev = V.q('SELECT * FROM charges WHERE idem_key = ?').get(idem);
    if (prev) {
      if (prev.token !== token || prev.amount !== amount) return res.status(409).json({ error: 'Clave de idempotencia reutilizada' });
      return res.json({ id: prev.id, status: prev.status, reason: prev.reason });
    }
    const t = V.q('SELECT * FROM tokens WHERE token = ?').get(String(token));
    if (!t || t.customer !== String(customer)) return res.status(404).json({ error: 'Token no encontrado' });
    const number = sec.decrypt(cfg.secrets.vaultKey, t.pan_enc);
    let status = 'aprobada', reason = null;
    if (expired(t.exp_month, t.exp_year)) { status = 'rechazada'; reason = 'tarjeta_vencida'; }
    else if (TEST_CARDS[number]?.outcome === 'rechazada') { status = 'rechazada'; reason = 'tarjeta_rechazada'; }
    else if (TEST_CARDS[number]?.outcome === 'fondos_insuficientes') { status = 'rechazada'; reason = 'fondos_insuficientes'; }
    const id = 'ch_' + sec.tok(14);
    V.q('INSERT INTO charges(id,idem_key,token,customer,amount,status,reason,created_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(id, idem, t.token, t.customer, amount, status, reason, Date.now());
    res.json({ id, status, reason });
  });

  app.use((req, res) => res.status(404).json({ error: 'No encontrado' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[bóveda]', err.message);
    res.status(status).json({ error: status === 500 ? 'Error interno' : 'Solicitud inválida' });
  });
  return app;
}

module.exports = { createVaultApp, storeToken, TEST_CARDS };

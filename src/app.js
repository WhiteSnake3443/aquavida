'use strict';
// Aplicación principal AquaVida (puerto 3000).
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const QRCode = require('qrcode');
const cfg = require('./config');
const { db } = require('./db');
const sec = require('./security');
const S = require('./sessions');
const disp = require('./dispensers');
const { vault } = require('./vault-client');
const { CUENTAS } = require('./cuentas-prueba');

const PUB = path.join(cfg.ROOT, 'publico');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const limiter = (windowMs, limit, msg, perUser = false) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: msg || 'Demasiadas solicitudes. Espera unos minutos.' },
  ...(perUser ? { keyGenerator: (req) => (req.user ? 'u' + req.user.id : 'ip' + req.ip) } : {}),
});
const bad = (res, error, status = 400) => res.status(status).json({ error });
const bottles = (ml) => Math.round((ml / cfg.BOTTLE_ML) * 10) / 10;
const maskEmail = (e) => { const [a, d] = String(e).split('@'); return `${a.slice(0, 2)}${'•'.repeat(Math.max(1, a.length - 2))}@${d}`; };
const REASONS = {
  tarjeta_rechazada: 'El banco rechazó la tarjeta.',
  fondos_insuficientes: 'La tarjeta no tiene fondos suficientes.',
  tarjeta_vencida: 'La tarjeta está vencida.',
};

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  // Protección contra DNS rebinding: sólo se aceptan peticiones dirigidas al host esperado.
  const appHost = new URL(cfg.APP_ORIGIN).host;
  app.use((req, res, next) => {
    if (req.headers.host === appHost) return next();
    if (req.method === 'GET' && /^\/[^/\\]/.test(req.originalUrl)) return res.redirect(302, cfg.APP_ORIGIN + req.originalUrl);
    if (req.method === 'GET' && req.originalUrl === '/') return res.redirect(302, cfg.APP_ORIGIN + '/');
    return res.status(421).json({ error: 'Host no permitido' });
  });

  // Cabeceras de seguridad. CSP estricta: sólo scripts y estilos propios, sin código en línea.
  const csp = {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'"], connectSrc: ["'self'"], frameSrc: [cfg.VAULT_ORIGIN], frameAncestors: ["'none'"],
    formAction: ["'self'"], baseUri: ["'none'"], objectSrc: ["'none'"],
  };
  if (cfg.PRODUCTION) csp.upgradeInsecureRequests = [];
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: csp },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: cfg.PRODUCTION ? { maxAge: 31536000, includeSubDomains: true } : false,
  }));
  app.use((req, res, next) => { res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'); next(); });

  app.use('/static', express.static(path.join(PUB, 'static'), { index: false, maxAge: cfg.PRODUCTION ? '1d' : 0 }));

  // Librerías del modelo 3D servidas localmente (sin CDN): Three.js 0.160 y la fuente Baloo 2.
  const NM = path.join(cfg.ROOT, 'node_modules');
  const threeFile = path.join(NM, 'three', 'build', 'three.module.js');
  // OrbitControls importa 'three' por nombre; se reescribe a la ruta local porque la CSP no permite import maps en línea.
  const orbitSrc = fs.readFileSync(path.join(NM, 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'), 'utf8')
    .replace(/from\s+['"]three['"]/g, "from '/static/vendor/three.module.js'");
  app.get('/static/vendor/three.module.js', (req, res) => res.type('text/javascript').sendFile(threeFile));
  app.get('/static/vendor/OrbitControls.js', (req, res) => res.type('text/javascript').send(orbitSrc));
  app.use('/static/vendor/fonts', express.static(path.join(NM, '@fontsource', 'baloo-2', 'files'), { index: false }));
  app.use(S.loadSession);

  // ---- Páginas ----
  const page = (file) => (req, res) => { res.set('Cache-Control', 'no-store'); res.sendFile(path.join(PUB, file)); };
  // Primero se inicia sesión; después se tiene acceso a la app, el simulador y el modelo 3D.
  const inicio = (u) => (u.role === 'admin' ? '/admin' : '/app');
  const conSesion = (file) => (req, res) => (req.user ? page(file)(req, res) : res.redirect('/login?next=' + encodeURIComponent(req.originalUrl)));
  app.get('/', (req, res) => res.redirect(req.user ? inicio(req.user) : '/login'));
  app.get('/login', (req, res) => (req.user ? res.redirect(inicio(req.user)) : page('login.html')(req, res)));
  app.get('/registro', (req, res) => (req.user ? res.redirect(inicio(req.user)) : page('registro.html')(req, res)));
  app.get('/app', conSesion('app.html'));
  app.get('/admin', (req, res) => (req.user?.role === 'admin' ? page('admin.html')(req, res) : req.user ? res.status(404).type('text').send('No encontrado') : res.redirect('/login?next=/admin')));
  app.get('/simulador', conSesion('simulador.html'));
  app.get('/modelo-3d', conSesion('modelo-3d.html'));

  // ---- API ----
  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(limiter(60e3, 400));
  api.use(S.originGuard);
  api.use(express.json({ limit: '10kb', strict: true }));
  const auth = [S.requireAuth, S.requireCsrf];

  // Autenticación
  api.post('/auth/registro', limiter(60 * 60e3, 10, 'Demasiados registros desde esta conexión. Intenta más tarde.'), async (req, res) => {
    const { name, email, password } = req.body ?? {};
    const n = sec.cleanName(name); const e = sec.cleanEmail(email);
    if (!n) return bad(res, 'Escribe tu nombre (2 a 60 letras).');
    if (!e) return bad(res, 'Escribe un correo válido.');
    const problem = sec.passwordProblem(password, e);
    if (problem) return bad(res, problem);
    const hash = await sec.hashPassword(password);
    let id;
    try { id = Number(db.q('INSERT INTO users(email,name,pw_hash,created_at) VALUES(?,?,?,?)').run(e, n, hash, Date.now()).lastInsertRowid); }
    catch (err) {
      if (String(err.message).includes('UNIQUE')) return bad(res, 'No se pudo crear la cuenta con esos datos. Si ya tienes cuenta, inicia sesión.');
      throw err;
    }
    S.destroySession(req, res);
    S.createSession(req, res, id);
    S.audit(req, id, 'registro');
    res.status(201).json({ ok: true });
  });

  api.post('/auth/login', limiter(15 * 60e3, 30, 'Demasiados intentos. Espera 15 minutos.'), async (req, res) => {
    const e = sec.cleanEmail(req.body?.email);
    const pw = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : '';
    const user = e ? db.q('SELECT * FROM users WHERE email = ?').get(e) : null;
    const now = Date.now();
    if (user && user.locked_until > now) {
      await sec.verifyPassword(pw, sec.dummyHash());
      S.audit(req, user.id, 'login_bloqueado');
      return bad(res, 'Demasiados intentos. Espera 15 minutos.', 429);
    }
    const ok = await sec.verifyPassword(pw, user ? user.pw_hash : sec.dummyHash());
    if (!user || !ok) {
      if (user) {
        const f = user.failed_logins + 1; const lock = f >= cfg.LOCK_AFTER;
        db.q('UPDATE users SET failed_logins=?, locked_until=? WHERE id=?').run(lock ? 0 : f, lock ? now + cfg.LOCK_MS : 0, user.id);
        S.audit(req, user.id, lock ? 'cuenta_bloqueada' : 'login_fallido');
      }
      return bad(res, 'Correo o contraseña incorrectos.', 401);
    }
    db.q('UPDATE users SET failed_logins=0, locked_until=0 WHERE id=?').run(user.id);
    S.destroySession(req, res); // nueva sesión en cada inicio: evita fijación de sesión
    if (user.totp_enabled) {
      S.createSession(req, res, user.id, { pending2fa: true });
      return res.json({ twofa: true });
    }
    S.createSession(req, res, user.id);
    S.audit(req, user.id, 'login');
    res.json({ ok: true, role: user.role });
  });

  api.post('/auth/2fa', limiter(15 * 60e3, 10, 'Demasiados intentos. Espera 15 minutos.'), (req, res) => {
    const s = req.session;
    if (!s || !s.pending_2fa) return bad(res, 'Inicia sesión de nuevo.', 401);
    const u = db.q('SELECT * FROM users WHERE id=?').get(s.user_id);
    const step = sec.totpVerify(sec.decrypt(cfg.secrets.dataKey, u.totp_secret_enc), String(req.body?.code || '').trim(), u.totp_last_step);
    if (step == null) { S.audit(req, u.id, '2fa_fallido'); return bad(res, 'Código incorrecto.', 401); }
    db.q('UPDATE users SET totp_last_step=? WHERE id=?').run(step, u.id);
    S.destroySession(req, res);
    S.createSession(req, res, u.id);
    S.audit(req, u.id, 'login');
    res.json({ ok: true, role: u.role });
  });

  api.post('/auth/logout', (req, res) => {
    if (req.session && !req.session.pending_2fa && !sec.safeEqual(req.get('x-csrf-token') || '', req.session.csrf)) return bad(res, 'Recarga la página.', 403);
    if (req.user) S.audit(req, req.user.id, 'logout');
    S.destroySession(req, res);
    res.json({ ok: true });
  });

  api.post('/auth/confirmar', ...auth, limiter(15 * 60e3, 10, 'Demasiados intentos. Espera 15 minutos.', true), async (req, res) => {
    const ok = await sec.verifyPassword(String(req.body?.password || '').slice(0, 128), req.user.pw_hash);
    if (!ok) { S.audit(req, req.user.id, 'confirmacion_fallida'); return bad(res, 'Contraseña incorrecta.', 401); }
    db.q('UPDATE sessions SET auth_time=? WHERE id_hash=?').run(Date.now(), req.session.id_hash);
    res.json({ ok: true });
  });

  api.get('/demo/cuentas', (req, res) => {
    if (!cfg.DEMO_MODE) return bad(res, 'No encontrado', 404);
    // Sólo se muestran las cuentas con etiqueta: un comprador y un administrador.
    res.json({ cuentas: CUENTAS.filter((c) => c.etiqueta).map(({ email, password, role, etiqueta, descripcion }) => ({ email, password, role, etiqueta, descripcion })) });
  });

  // Usuario
  api.get('/me', S.requireAuth, (req, res) => {
    const u = req.user;
    res.json({ id: u.id, name: u.name, email: u.email, role: u.role, balance_cents: u.balance_cents, totp_enabled: !!u.totp_enabled,
      csrf: req.session.csrf, vault_origin: cfg.VAULT_ORIGIN, demo: cfg.DEMO_MODE, volumes: cfg.VOLUMES, bottle_ml: cfg.BOTTLE_ML,
      recharge: { min: cfg.RECHARGE_MIN, max: cfg.RECHARGE_MAX } });
  });

  api.get('/resumen', S.requireAuth, (req, res) => {
    const u = req.user;
    const movs = db.q('SELECT kind, amount_cents, balance_after, description, created_at FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 8').all(u.id);
    const com = db.q("SELECT COALESCE(SUM(ml),0) AS ml FROM orders WHERE status='completado'").get().ml + cfg.COMMUNITY_BASE_ML;
    res.json({ balance_cents: u.balance_cents, ml_total: u.ml_total, bottles: bottles(u.ml_total),
      plastic_g: Math.round(bottles(u.ml_total) * cfg.PET_G), movimientos: movs,
      comunidad: { litros: Math.round(com / 1000), botellas: Math.round(com / cfg.BOTTLE_ML) } });
  });

  // Tarjetas (sólo token + últimos 4 dígitos)
  api.get('/tarjetas', S.requireAuth, (req, res) => {
    res.json({ cards: db.q('SELECT id, brand, last4, exp_month, exp_year, holder FROM cards WHERE user_id=? ORDER BY id').all(req.user.id) });
  });
  api.post('/tarjetas/iniciar', ...auth, S.requireRecentAuth, limiter(10 * 60e3, 15, null, true), async (req, res) => {
    const n = db.q('SELECT COUNT(*) AS n FROM cards WHERE user_id=?').get(req.user.id).n;
    if (n >= cfg.MAX_CARDS) return bad(res, `Puedes guardar hasta ${cfg.MAX_CARDS} tarjetas.`);
    const si = await vault('POST', '/v1/setup_intents', { customer: String(req.user.id) });
    res.json({ url: `${cfg.VAULT_ORIGIN}/fields?cs=${encodeURIComponent(si.client_secret)}` });
  });
  api.post('/tarjetas', ...auth, S.requireRecentAuth, async (req, res) => {
    const token = String(req.body?.token || '');
    if (!/^tok_[A-Za-z0-9_-]{20,30}$/.test(token)) return bad(res, 'Token inválido.');
    let t;
    try { t = await vault('GET', `/v1/tokens/${token}`); } catch (e) { if (e.vault) return bad(res, 'Token inválido.'); throw e; }
    if (t.customer !== String(req.user.id) || Date.now() - t.created_at > 15 * 60e3) return bad(res, 'Token inválido.', 403);
    if (db.q('SELECT 1 FROM cards WHERE token=?').get(token)) return bad(res, 'Esa tarjeta ya está guardada.', 409);
    const n = db.q('SELECT COUNT(*) AS n FROM cards WHERE user_id=?').get(req.user.id).n;
    if (n >= cfg.MAX_CARDS) return bad(res, `Puedes guardar hasta ${cfg.MAX_CARDS} tarjetas.`);
    const id = Number(db.q('INSERT INTO cards(user_id,token,brand,last4,exp_month,exp_year,holder,created_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(req.user.id, token, t.brand, t.last4, t.exp_month, t.exp_year, t.holder, Date.now()).lastInsertRowid);
    S.audit(req, req.user.id, 'tarjeta_agregada', `${t.brand} •••• ${t.last4}`);
    res.status(201).json({ card: { id, brand: t.brand, last4: t.last4, exp_month: t.exp_month, exp_year: t.exp_year, holder: t.holder } });
  });
  api.delete('/tarjetas/:id', ...auth, S.requireRecentAuth, async (req, res) => {
    const c = db.q('SELECT * FROM cards WHERE id=? AND user_id=?').get(Number(req.params.id), req.user.id);
    if (!c) return bad(res, 'Tarjeta no encontrada.', 404);
    await vault('DELETE', `/v1/tokens/${c.token}`);
    db.q('DELETE FROM cards WHERE id=?').run(c.id);
    S.audit(req, req.user.id, 'tarjeta_eliminada', `${c.brand} •••• ${c.last4}`);
    res.json({ ok: true });
  });

  // Recargas de saldo
  api.post('/recargas', ...auth, S.requireRecentAuth, limiter(10 * 60e3, 10, 'Demasiadas recargas seguidas. Espera unos minutos.', true), async (req, res) => {
    const uid = req.user.id;
    // El monto debe llegar como número entero (no se convierte texto: "5000" se rechaza)
    const amount = typeof req.body?.amount_cents === 'number' ? req.body.amount_cents : NaN; const cardId = Number(req.body?.card_id); const idem = String(req.body?.idem || '');
    if (!Number.isInteger(amount) || amount % 100 !== 0 || amount < cfg.RECHARGE_MIN || amount > cfg.RECHARGE_MAX) {
      return bad(res, `El monto debe estar entre RD$${cfg.RECHARGE_MIN / 100} y RD$${(cfg.RECHARGE_MAX / 100).toLocaleString('es-DO')}, en pesos enteros.`);
    }
    if (!UUID.test(idem)) return bad(res, 'Solicitud inválida.');
    const card = db.q('SELECT * FROM cards WHERE id=? AND user_id=?').get(cardId, uid);
    if (!card) return bad(res, 'Elige una tarjeta guardada.', 404);
    const prev = db.q('SELECT * FROM recharges WHERE user_id=? AND idem_key=?').get(uid, idem);
    if (prev) return res.json({ status: prev.status, reason: REASONS[prev.reason] || null, balance_cents: req.user.balance_cents });
    // Cuentan las aprobadas y las que están en proceso: así varias recargas simultáneas no pueden pasar juntas el límite.
    const day = db.q("SELECT COALESCE(SUM(amount_cents),0) AS s FROM recharges WHERE user_id=? AND status IN ('aprobada','procesando') AND created_at > ?").get(uid, Date.now() - 864e5).s;
    if (day + amount > cfg.RECHARGE_DAILY_MAX) return bad(res, `Límite de recargas: RD$${(cfg.RECHARGE_DAILY_MAX / 100).toLocaleString('es-DO')} cada 24 horas.`, 422);

    let rid;
    try {
      rid = Number(db.q("INSERT INTO recharges(user_id,idem_key,amount_cents,card_id,status,created_at) VALUES(?,?,?,?,'procesando',?)")
        .run(uid, idem, amount, card.id, Date.now()).lastInsertRowid);
    } catch (e) { if (String(e.message).includes('UNIQUE')) return bad(res, 'Esta recarga ya se está procesando.', 409); throw e; }

    let ch;
    try { ch = await vault('POST', '/v1/charges', { token: card.token, customer: String(uid), amount, currency: 'DOP', idempotency_key: `rc_${rid}` }); }
    catch (e) { db.q("UPDATE recharges SET status='error' WHERE id=?").run(rid); throw e; }

    if (ch.status === 'aprobada') {
      const bal = db.tx(() => {
        db.q('UPDATE users SET balance_cents = balance_cents + ? WHERE id=?').run(amount, uid);
        const b = db.q('SELECT balance_cents FROM users WHERE id=?').get(uid).balance_cents;
        db.q("INSERT INTO ledger(user_id,kind,amount_cents,balance_after,ref,description,created_at) VALUES(?,'recarga',?,?,?,?,?)")
          .run(uid, amount, b, ch.id, `${card.brand} •••• ${card.last4}`, Date.now());
        db.q("UPDATE recharges SET status='aprobada', processor_ref=? WHERE id=?").run(ch.id, rid);
        return b;
      });
      S.audit(req, uid, 'recarga', `RD$${amount / 100} · ${card.brand} •••• ${card.last4}`);
      return res.json({ status: 'aprobada', balance_cents: bal });
    }
    db.q("UPDATE recharges SET status='rechazada', reason=?, processor_ref=? WHERE id=?").run(ch.reason, ch.id, rid);
    S.audit(req, uid, 'recarga_rechazada', `${card.brand} •••• ${card.last4}: ${ch.reason}`);
    res.json({ status: 'rechazada', reason: REASONS[ch.reason] || 'La tarjeta fue rechazada.', balance_cents: req.user.balance_cents });
  });

  // Dispensar
  const normCode = (v) => { const c = String(v || '').toUpperCase().replace(/[\s-]/g, ''); return /^[A-HJ-NP-Z2-9]{6}$/.test(c) ? c : null; };
  api.post('/dispensar/vincular', ...auth, limiter(5 * 60e3, 15, 'Demasiados códigos probados. Espera unos minutos.', true), (req, res) => {
    const code = normCode(req.body?.code);
    if (!code) return bad(res, 'Escribe el código de 6 caracteres que aparece en la pantalla del dispensador.');
    const r = disp.reserve(code, req.user.id);
    if (!r.ok) return bad(res, r.error, r.status);
    res.json({ dispenser: { id: r.dispenser.id, name: r.dispenser.name, location: r.dispenser.location }, balance_cents: req.user.balance_cents });
  });
  api.post('/pedidos', ...auth, limiter(5 * 60e3, 20, null, true), (req, res) => {
    const code = normCode(req.body?.code); const ml = Number(req.body?.ml); const idem = String(req.body?.idem || '');
    if (!code || !UUID.test(idem)) return bad(res, 'Solicitud inválida.');
    const r = disp.createOrder({ userId: req.user.id, code, ml, idem });
    if (!r.ok) return bad(res, r.error, r.status);
    S.audit(req, req.user.id, 'compra', `${ml} mL · ${r.order.dispenser_id}`);
    res.status(201).json({ order: r.order });
  });
  api.get('/pedidos/:id', S.requireAuth, (req, res) => {
    const o = db.q('SELECT * FROM orders WHERE id=? AND user_id=?').get(String(req.params.id), req.user.id);
    if (!o) return bad(res, 'Pedido no encontrado.', 404);
    res.json({ order: disp.orderView(o), balance_cents: req.user.balance_cents });
  });

  // Seguridad de la cuenta
  api.post('/seguridad/contrasena', ...auth, limiter(15 * 60e3, 10, null, true), async (req, res) => {
    const { actual, nueva } = req.body ?? {};
    if (!(await sec.verifyPassword(String(actual || '').slice(0, 128), req.user.pw_hash))) return bad(res, 'La contraseña actual no es correcta.', 401);
    const problem = sec.passwordProblem(nueva, req.user.email);
    if (problem) return bad(res, problem);
    if (actual === nueva) return bad(res, 'La nueva contraseña debe ser distinta.');
    db.q('UPDATE users SET pw_hash=? WHERE id=?').run(await sec.hashPassword(nueva), req.user.id);
    db.q('DELETE FROM sessions WHERE user_id=? AND id_hash<>?').run(req.user.id, req.session.id_hash);
    db.q('UPDATE sessions SET auth_time=? WHERE id_hash=?').run(Date.now(), req.session.id_hash);
    S.audit(req, req.user.id, 'contrasena_cambiada');
    res.json({ ok: true });
  });
  api.post('/seguridad/2fa/iniciar', ...auth, S.requireRecentAuth, async (req, res) => {
    if (req.user.totp_enabled) return bad(res, 'La verificación en dos pasos ya está activa.');
    const secret = sec.newTotpSecret();
    db.q('UPDATE users SET totp_pending_enc=? WHERE id=?').run(sec.encrypt(cfg.secrets.dataKey, secret), req.user.id);
    const uri = `otpauth://totp/AquaVida:${encodeURIComponent(req.user.email)}?secret=${secret}&issuer=AquaVida&digits=6&period=30`;
    res.json({ secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) });
  });
  api.post('/seguridad/2fa/activar', ...auth, limiter(15 * 60e3, 10, null, true), (req, res) => {
    const u = req.user;
    if (!u.totp_pending_enc) return bad(res, 'Primero genera el código QR.');
    const secret = sec.decrypt(cfg.secrets.dataKey, u.totp_pending_enc);
    const step = sec.totpVerify(secret, String(req.body?.code || '').trim(), null);
    if (step == null) return bad(res, 'El código no coincide. Revisa la hora del teléfono e intenta de nuevo.');
    db.q('UPDATE users SET totp_secret_enc=?, totp_pending_enc=NULL, totp_enabled=1, totp_last_step=? WHERE id=?').run(u.totp_pending_enc, step, u.id);
    S.audit(req, u.id, '2fa_activada');
    res.json({ ok: true });
  });
  api.post('/seguridad/2fa/desactivar', ...auth, limiter(15 * 60e3, 10, null, true), async (req, res) => {
    const u = req.user;
    if (!u.totp_enabled) return bad(res, 'La verificación en dos pasos no está activa.');
    if (!(await sec.verifyPassword(String(req.body?.password || '').slice(0, 128), u.pw_hash))) return bad(res, 'Contraseña incorrecta.', 401);
    if (sec.totpVerify(sec.decrypt(cfg.secrets.dataKey, u.totp_secret_enc), String(req.body?.code || '').trim(), u.totp_last_step) == null) return bad(res, 'Código incorrecto.', 401);
    db.q('UPDATE users SET totp_secret_enc=NULL, totp_enabled=0, totp_last_step=NULL WHERE id=?').run(u.id);
    S.audit(req, u.id, '2fa_desactivada');
    res.json({ ok: true });
  });
  api.get('/seguridad/sesiones', S.requireAuth, (req, res) => {
    const rows = db.q('SELECT id_hash, created_at, last_seen, ip, ua FROM sessions WHERE user_id=? AND pending_2fa=0 ORDER BY last_seen DESC').all(req.user.id);
    res.json({ sesiones: rows.map((r) => ({ actual: r.id_hash === req.session.id_hash, created_at: r.created_at, last_seen: r.last_seen, ip: r.ip, ua: r.ua })) });
  });
  api.post('/seguridad/sesiones/cerrar-otras', ...auth, (req, res) => {
    const n = db.q('DELETE FROM sessions WHERE user_id=? AND id_hash<>?').run(req.user.id, req.session.id_hash).changes;
    S.audit(req, req.user.id, 'sesiones_cerradas', `${n}`);
    res.json({ cerradas: n });
  });
  api.get('/seguridad/actividad', S.requireAuth, (req, res) => {
    res.json({ eventos: db.q('SELECT event, detail, ip, created_at FROM audit WHERE user_id=? ORDER BY id DESC LIMIT 20').all(req.user.id) });
  });

  // Administración
  api.get('/admin/resumen', S.requireAdmin, (req, res) => {
    const dispensers = disp.list().map((id) => disp.dispenserInfo(id));
    const totals = db.q("SELECT COUNT(*) AS n, COALESCE(SUM(real_ml),0) AS ml, COALESCE(SUM(price_cents),0) AS ventas FROM orders WHERE status='completado'").get();
    const today = db.q("SELECT COALESCE(SUM(real_ml),0) AS ml, COUNT(*) AS n FROM orders WHERE status='completado' AND updated_at > ?").get(Date.now() - 864e5);
    const pedidos = db.q('SELECT o.id, o.dispenser_id, o.ml, o.real_ml, o.status, o.price_cents, o.created_at, u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 15').all()
      .map((o) => ({ ...o, email: maskEmail(o.email), error_pct: o.real_ml ? Math.round(((o.real_ml - o.ml) / o.ml) * 1000) / 10 : null }));
    const usuarios = db.q('SELECT id, email, name, role, balance_cents, locked_until, totp_enabled, is_test FROM users ORDER BY id').all()
      .map((u) => ({ ...u, bloqueado: u.locked_until > Date.now(), totp_enabled: !!u.totp_enabled }));
    const eventos = db.q('SELECT a.event, a.detail, a.ip, a.created_at, u.email FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 25').all()
      .map((e) => ({ ...e, email: e.email ? maskEmail(e.email) : null }));
    res.json({ dispensers, totals: { usos: totals.n, litros: totals.ml / 1000, ventas_cents: totals.ventas, botellas: bottles(totals.ml) },
      hoy: { usos: today.n, litros: today.ml / 1000 }, pedidos, usuarios, eventos,
      proveedor: disp.proveedor.datos(), avisos: disp.proveedor.recientes(), ahora: Date.now() });
  });
  api.post('/admin/dispensadores/:id/:accion', S.requireAdmin, S.requireCsrf, (req, res) => {
    const id = String(req.params.id), a = String(req.params.accion);
    if (!disp.accion(id, a)) return bad(res, 'Acción no válida.', 404);
    S.audit(req, req.user.id, 'admin_' + a.replace(/-/g, '_'), id);
    res.json({ ok: true, dispenser: disp.dispenserInfo(id) });
  });
  api.post('/admin/usuarios/:id/desbloquear', S.requireAdmin, S.requireCsrf, (req, res) => {
    const r = db.q('UPDATE users SET locked_until=0, failed_logins=0 WHERE id=?').run(Number(req.params.id));
    if (!r.changes) return bad(res, 'Usuario no encontrado.', 404);
    S.audit(req, req.user.id, 'admin_desbloqueo', String(req.params.id));
    res.json({ ok: true });
  });

  // Simulador (pantalla pública del dispensador; no expone datos de usuarios)
  const qrCache = new Map();
  // La pantalla simulada exige sesión. En producción el código de vinculación sólo se ve en la pantalla física
  // del dispensador: esta API no lo entrega fuera del modo demostración (evita vincular a distancia).
  api.get('/simulador/dispensadores', S.requireAuth, (req, res) => {
    res.json({ dispensadores: disp.list().map((id) => { const d = disp.dispenserInfo(id); return { id: d.id, name: d.name, location: d.location }; }) });
  });
  api.get('/simulador/dispensadores/:id', S.requireAuth, async (req, res) => {
    const info = disp.screenInfo(String(req.params.id));
    if (!info) return bad(res, 'Dispensador no encontrado.', 404);
    if (!cfg.DEMO_MODE) info.code = null;
    let qr = null, link = null;
    if (info.code) {
      link = `${cfg.APP_ORIGIN}/app#dispensar/${info.code}`;
      if (!qrCache.has(info.code)) { if (qrCache.size > 50) qrCache.clear(); qrCache.set(info.code, await QRCode.toDataURL(link, { margin: 1, width: 240 })); }
      qr = qrCache.get(info.code);
    }
    const com = db.q("SELECT COALESCE(SUM(ml),0) AS ml FROM orders WHERE status='completado'").get().ml + cfg.COMMUNITY_BASE_ML;
    res.json({ ...info, qr, link, comunidad_botellas: Math.round(com / cfg.BOTTLE_ML) });
  });
  // Controles de simulación (modelo 3D y simulador): cualquier usuario con sesión, sólo en el modo de demostración.
  // Usan el mismo comando firmado que el administrador, así el panel de administración ve exactamente lo mismo.
  api.post('/simulador/dispensadores/:id/:accion', ...auth, limiter(60e3, 30, null, true), (req, res) => {
    if (!cfg.DEMO_MODE) return bad(res, 'No encontrado', 404);
    const id = String(req.params.id), a = String(req.params.accion);
    if (!disp.accion(id, a)) return bad(res, 'Acción no válida.', 404);
    S.audit(req, req.user.id, 'simulacion_' + a.replace(/-/g, '_'), id);
    res.json({ ok: true, dispenser: disp.dispenserInfo(id) });
  });

  api.use((req, res) => bad(res, 'No encontrado', 404));
  app.use('/api', api);

  app.use((req, res) => res.status(404).type('text').send('No encontrado'));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let status = err.status || err.statusCode || 500;
    if (err.type === 'entity.too.large') status = 413;
    if (status >= 500 && !err.expose) console.error('[app]', err.message);
    const msg = err.expose && err.message ? err.message : status === 413 ? 'Solicitud demasiado grande.' : status < 500 ? 'Solicitud inválida.' : 'Ocurrió un error. Intenta de nuevo.';
    res.status(status).json({ error: msg });
  });
  return app;
}

module.exports = { createApp };

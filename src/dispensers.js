'use strict';
// Lado servidor de los dispensadores: códigos de vinculación, pedidos, cobro, reembolso
// y recepción de mensajes firmados del dispensador.
const crypto = require('node:crypto');
const cfg = require('./config');
const { db } = require('./db');
const sec = require('./security');
const { VirtualDevice, sign, verify } = require('./virtual-device');
const prov = require('./proveedor');

const devices = new Map();   // id -> VirtualDevice
const codes = new Map();     // id -> { code, exp, reservedBy }
const lastSeq = new Map();
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L

function issueCode(id) {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  const exp = Date.now() + cfg.CODE_TTL_MS;
  db.tx(() => {
    db.q('DELETE FROM pairing_codes WHERE dispenser_id = ? AND (used = 1 OR expires_at < ?)').run(id, Date.now());
    db.q('INSERT INTO pairing_codes(code_hash, dispenser_id, expires_at) VALUES(?,?,?)').run(sec.sha256(code), id, exp);
  });
  codes.set(id, { code, exp, reservedBy: null });
}

function init() {
  // Si el servidor se apagó a mitad de una dispensación, esos pedidos se reembolsan.
  for (const o of db.q("SELECT id FROM orders WHERE status IN ('pagado','dispensando')").all()) refund(o.id, 'reinicio_del_sistema');
  for (const d of db.q('SELECT * FROM dispensers').all()) {
    devices.set(d.id, new VirtualDevice(d.id, cfg.secrets.devices[d.id], onUplink, d));
    issueCode(d.id);
  }
  // El proveedor actúa sobre el dispensador con los mismos comandos firmados que usa el administrador.
  prov.conectar((id, action, extra) => adminCommand(id, action, extra),
    (id) => db.q('SELECT location FROM dispensers WHERE id=?').get(id)?.location || '');
  setInterval(() => {
    for (const dev of devices.values()) dev.tick(0.2 * cfg.SIM_SPEED);
    prov.tick([...devices.keys()], (id) => devices.get(id).main);
    const now = Date.now();
    for (const [id, c] of codes) if (now > c.exp && devices.get(id).state !== 'dispensando') issueCode(id);
  }, 200).unref();
}

// Mensajes que llegan desde el dispensador (firmados con su secreto).
function onUplink(id, msg) {
  const secret = cfg.secrets.devices[id];
  const p = secret && verify(secret, msg);
  if (!p || p.dispenser !== id) return;
  if (p.seq <= (lastSeq.get(id) || 0)) return; // descarta mensajes viejos o repetidos
  lastSeq.set(id, p.seq);
  const now = Date.now();
  if (p.type === 'telemetria') {
    const d = db.q('SELECT low_alert FROM dispensers WHERE id = ?').get(id);
    const low = p.level_main < cfg.LOW_LEVEL ? 1 : 0;
    db.q('UPDATE dispensers SET level_main=?, level_sec=?, temp=?, low_alert=?, last_seen=? WHERE id=?')
      .run(p.level_main, p.level_sec, p.temp, low, now, id);
    if (low && !d.low_alert) {
      db.q('INSERT INTO audit(user_id,event,detail,created_at) VALUES(NULL,?,?,?)')
        .run('alerta_nivel_bajo', `${id}: depósito principal al ${Math.round(p.level_main * 100)} %`, now);
    }
    prov.telemetria(id, p.level_main, p.mantenimiento); // abre el aviso al proveedor o cierra la visita
  } else if (p.type === 'progreso') {
    db.q("UPDATE orders SET dispensed_ml=?, updated_at=? WHERE id=? AND dispenser_id=? AND status='dispensando'").run(p.ml, now, p.order, id);
  } else if (p.type === 'completado') {
    db.tx(() => {
      const o = db.q("SELECT * FROM orders WHERE id=? AND dispenser_id=? AND status='dispensando'").get(p.order, id);
      if (!o) return;
      db.q("UPDATE orders SET status='completado', dispensed_ml=?, real_ml=?, pulses=?, updated_at=? WHERE id=?").run(o.ml, p.real_ml, p.pulses, now, o.id);
      db.q('UPDATE users SET ml_total = ml_total + ? WHERE id=?').run(o.ml, o.user_id);
      db.q('UPDATE dispensers SET uses = uses + 1, ml_total = ml_total + ? WHERE id=?').run(p.real_ml, id);
    });
  }
}

function dispenserInfo(id) {
  const d = db.q('SELECT * FROM dispensers WHERE id = ?').get(id);
  if (!d) return null;
  const dev = devices.get(id);
  // Niveles y temperatura en vivo del dispositivo (la base se actualiza con la telemetría cada 2 s).
  return { id: d.id, name: d.name, location: d.location, state: dev.state, level_main: dev.main,
    level_sec: dev.sec, temp: dev.temp, compresor: !!dev.comp, low_alert: dev.main < cfg.LOW_LEVEL, uses: d.uses, ml_total: d.ml_total,
    mantenimiento: dev.maint ? dev.maint.motivo : null, llenando: dev.filling > 0,
    aviso: prov.actual(id), proxima_visita: prov.datos().plan.proxima };
}

// El usuario escribe (o escanea) el código que muestra la pantalla del dispensador.
function reserve(code, userId) {
  const row = db.q('SELECT * FROM pairing_codes WHERE code_hash = ?').get(sec.sha256(code));
  const now = Date.now();
  if (!row || row.used || row.expires_at < now) return { ok: false, status: 404, error: 'Código inválido o vencido. Usa el código que aparece ahora en la pantalla.' };
  if (row.reserved_by && row.reserved_by !== userId) return { ok: false, status: 409, error: 'Otra persona está usando este dispensador. Espera un momento.' };
  const dev = devices.get(row.dispenser_id);
  if (dev.state !== 'disponible') return { ok: false, status: 409, error: dev.state === 'dispensando' ? 'El dispensador está sirviendo agua. Espera un momento.'
    : dev.state === 'mantenimiento' ? `El dispensador está en mantenimiento (${dev.maint.motivo.toLowerCase()}). Vuelve en unos minutos.` : 'El dispensador está fuera de servicio por nivel bajo.' };
  const exp = now + cfg.CODE_RESERVE_MS;
  db.q('UPDATE pairing_codes SET reserved_by=?, expires_at=? WHERE code_hash=?').run(userId, exp, row.code_hash);
  const c = codes.get(row.dispenser_id);
  if (c && c.code === code) { c.exp = exp; c.reservedBy = userId; }
  return { ok: true, dispenser: dispenserInfo(row.dispenser_id) };
}

function orderView(o) {
  return { id: o.id, dispenser_id: o.dispenser_id, ml: o.ml, price_cents: o.price_cents, status: o.status,
    dispensed_ml: o.dispensed_ml, real_ml: o.real_ml, pulses: o.pulses, fail_reason: o.fail_reason, created_at: o.created_at };
}

const FAIL_TEXT = {
  nivel_insuficiente: 'El dispensador no tiene agua suficiente.', ocupado: 'El dispensador está ocupado.',
  autorizacion_vencida: 'La autorización venció.', firma_invalida: 'Error de seguridad con el dispensador.',
  mantenimiento: 'El dispensador entró en mantenimiento.',
};

// Cobra el saldo y envía la autorización firmada al dispensador. Si el dispensador la rechaza, reembolsa.
function createOrder({ userId, code, ml, idem }) {
  const vol = cfg.VOLUMES.find((v) => v.ml === ml);
  if (!vol) return { ok: false, status: 400, error: 'Volumen no válido.' };
  const prev = db.q('SELECT * FROM orders WHERE user_id=? AND idem_key=?').get(userId, idem);
  if (prev) return { ok: true, order: orderView(prev) };

  const row = db.q('SELECT * FROM pairing_codes WHERE code_hash = ?').get(sec.sha256(code));
  const now = Date.now();
  if (!row || row.used || row.expires_at < now || row.reserved_by !== userId) {
    return { ok: false, status: 409, error: 'El código venció. Escanea el código nuevo de la pantalla.' };
  }
  const dev = devices.get(row.dispenser_id);
  if (dev.state !== 'disponible') return { ok: false, status: 409, error: 'El dispensador no está disponible en este momento.' };

  const orderId = 'ped_' + sec.tok(12);
  const paid = db.tx(() => {
    const u = db.q('SELECT balance_cents FROM users WHERE id=?').get(userId);
    if (u.balance_cents < vol.price_cents) return null;
    const bal = u.balance_cents - vol.price_cents;
    db.q('UPDATE users SET balance_cents=? WHERE id=?').run(bal, userId);
    db.q("INSERT INTO ledger(user_id,kind,amount_cents,balance_after,ref,description,created_at) VALUES(?,'compra',?,?,?,?,?)")
      .run(userId, -vol.price_cents, bal, orderId, `${ml} mL · ${row.dispenser_id}`, now);
    db.q("INSERT INTO orders(id,user_id,dispenser_id,ml,price_cents,status,idem_key,created_at,updated_at) VALUES(?,?,?,?,?,'pagado',?,?,?)")
      .run(orderId, userId, row.dispenser_id, ml, vol.price_cents, idem, now, now);
    db.q('UPDATE pairing_codes SET used=1 WHERE code_hash=?').run(row.code_hash);
    return bal;
  });
  if (paid === null) return { ok: false, status: 402, error: 'Saldo insuficiente. Recarga tu saldo para continuar.' };

  const auth = sign(cfg.secrets.devices[row.dispenser_id], {
    type: 'autorizacion', order: orderId, dispenser: row.dispenser_id, ml, nonce: sec.tok(16), exp: now + 60e3,
  });
  const r = dev.receive(auth);
  if (!r.ok) {
    refund(orderId, r.reason);
    issueCode(row.dispenser_id);
    return { ok: false, status: 409, error: `${FAIL_TEXT[r.reason] || 'El dispensador rechazó la orden.'} Te devolvimos el saldo.` };
  }
  db.q("UPDATE orders SET status='dispensando', updated_at=? WHERE id=?").run(Date.now(), orderId);
  issueCode(row.dispenser_id);
  return { ok: true, order: orderView(db.q('SELECT * FROM orders WHERE id=?').get(orderId)) };
}

function refund(orderId, reason) {
  db.tx(() => {
    const o = db.q("SELECT * FROM orders WHERE id=? AND status IN ('pagado','dispensando')").get(orderId);
    if (!o) return;
    const u = db.q('SELECT balance_cents FROM users WHERE id=?').get(o.user_id);
    const bal = u.balance_cents + o.price_cents;
    db.q('UPDATE users SET balance_cents=? WHERE id=?').run(bal, o.user_id);
    db.q("INSERT INTO ledger(user_id,kind,amount_cents,balance_after,ref,description,created_at) VALUES(?,'reembolso',?,?,?,?,?)")
      .run(o.user_id, o.price_cents, bal, o.id, 'Reembolso automático', Date.now());
    db.q("UPDATE orders SET status='reembolsado', fail_reason=?, updated_at=? WHERE id=?").run(reason, Date.now(), o.id);
  });
}

function adminCommand(id, action, extra = {}) {
  const dev = devices.get(id);
  if (!dev) return false;
  return dev.command(sign(cfg.secrets.devices[id], { ...extra, type: 'comando', action, dispenser: id, nonce: sec.tok(16), exp: Date.now() + 30e3 }));
}

// Acciones de los botones (administrador, modelo 3D y simulador): todas pasan por comandos firmados.
const ACCIONES = {
  reabastecer: (id) => { const ok = adminCommand(id, 'reabastecer'); if (ok) prov.llenadoManual(id, devices.get(id).maint?.motivo); return ok; },
  'nivel-bajo': (id) => adminCommand(id, 'nivel_bajo'),
  mantenimiento: (id) => adminCommand(id, 'mantenimiento_on', { motivo: 'Mantenimiento técnico: limpieza y revisión del equipo' }),
  'fin-mantenimiento': (id) => adminCommand(id, 'mantenimiento_off'),
  adelantar: (id) => (devices.has(id) ? !!prov.adelantar(id, devices.get(id).main) : false), // el proveedor llega ya
};
function accion(id, nombre) { const fn = ACCIONES[nombre]; return fn ? fn(id) : false; }

// Información pública que muestra la pantalla del dispensador (sin datos de usuarios).
function screenInfo(id) {
  const info = dispenserInfo(id);
  if (!info) return null;
  const dev = devices.get(id); const c = codes.get(id);
  return {
    ...info,
    code: info.state === 'disponible' ? c.code : null,
    code_expires_in: Math.max(0, Math.round((c.exp - Date.now()) / 1000)),
    reserved: !!c.reservedBy,
    progress: dev.job ? { target: dev.job.target, ml: Math.min(dev.job.target, Math.floor(dev.job.real / (1 + dev.job.err))) } : null,
  };
}

module.exports = { init, reserve, createOrder, orderView, screenInfo, dispenserInfo, adminCommand, accion, list: () => [...devices.keys()], proveedor: prov };

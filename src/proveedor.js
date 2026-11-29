'use strict';
/*
  AVISO AL PROVEEDOR DE AGUA (simulado)
  -------------------------------------
  1. El sensor de nivel del depósito principal mide < 20 %.
  2. El ESP32 lo reporta al servidor en su telemetría firmada.
  3. El servidor crea un aviso y lo "envía" al proveedor por WhatsApp y correo  → estado «enviado».
  4. El proveedor responde que va en camino                                    → estado «confirmado» (con hora estimada).
  5. El proveedor llega y rellena el depósito (o el administrador lo marca)      → estado «reabastecido».
  En producción, el paso 3 usaría un servicio real de mensajería (por ejemplo la API de WhatsApp Business o un
  servidor de correo). Aquí sólo se guarda el mensaje y se simula la respuesta para poder demostrar el flujo.
*/
const cfg = require('./config');
const { db } = require('./db');

const P = cfg.SUPPLIER;
let reabastecer = () => false; // lo conecta dispensers.init()
function conectar(fn) { reabastecer = fn; }

const abierto = (id) => db.q("SELECT * FROM supplier_alerts WHERE dispenser_id=? AND status<>'reabastecido' ORDER BY id DESC LIMIT 1").get(id);
const pct = (v) => Math.round(v * 100);

function mensaje(d, level) {
  const litros = Math.round(level * cfg.TANK_MAIN_ML / 100) / 10;
  const faltan = Math.round((1 - level) * cfg.TANK_MAIN_ML / 1000);
  return `AquaVida · Nivel bajo\nDispensador ${d.id} (${d.location})\nDepósito principal: ${pct(level)} % (${litros} L de ${cfg.TANK_MAIN_ML / 1000} L)\n`
    + `Se necesitan unos ${faltan} L de agua potable. Responda para confirmar la visita.`;
}

// Llamado cuando llega la telemetría: abre un aviso al bajar del umbral y lo cierra al reabastecer.
function telemetria(id, level) {
  const a = abierto(id);
  if (level < cfg.LOW_LEVEL && !a) {
    const d = db.q('SELECT id, location FROM dispensers WHERE id=?').get(id);
    const now = Date.now();
    db.q("INSERT INTO supplier_alerts(dispenser_id, level, status, message, created_at) VALUES(?,?,'enviado',?,?)").run(id, level, mensaje(d, level), now);
    db.q('INSERT INTO audit(user_id,event,detail,created_at) VALUES(NULL,?,?,?)')
      .run('aviso_proveedor', `${id}: aviso enviado a ${P.nombre} por ${P.canal} (depósito al ${pct(level)} %)`, now);
  } else if (a && level >= 0.9) {
    db.q("UPDATE supplier_alerts SET status='reabastecido', done_at=? WHERE id=?").run(Date.now(), a.id);
  }
}

// Avanza la respuesta simulada del proveedor (se llama cada 200 ms).
function tick() {
  const now = Date.now();
  for (const a of db.q("SELECT * FROM supplier_alerts WHERE status<>'reabastecido'").all()) {
    if (a.status === 'enviado' && now - a.created_at >= P.respuestaMs) {
      db.q("UPDATE supplier_alerts SET status='confirmado', ack_at=?, eta_at=?, reply=? WHERE id=?")
        .run(now, now + P.llegadaMs, `Recibido. Vamos en camino al dispensador ${a.dispenser_id}; llegamos en unos ${P.llegadaReal}.`, a.id);
    } else if (a.status === 'confirmado' && now >= a.eta_at) {
      reabastecer(a.dispenser_id); // el proveedor llegó y rellenó el depósito (la telemetría cierra el aviso)
      db.q("UPDATE supplier_alerts SET status='reabastecido', done_at=? WHERE id=? AND status='confirmado'").run(now, a.id);
    }
  }
}

function vista(a) {
  if (!a) return null;
  return { id: a.id, dispenser_id: a.dispenser_id, nivel: a.level, estado: a.status, mensaje: a.message, respuesta: a.reply,
    creado: a.created_at, confirmado: a.ack_at, llega: a.eta_at, reabastecido: a.done_at,
    llega_en_s: a.status === 'confirmado' && a.eta_at ? Math.max(0, Math.round((a.eta_at - Date.now()) / 1000)) : null };
}
// Aviso actual de un dispensador: el abierto o el último cerrado hace menos de 20 s (para mostrar «reabastecido»).
function actual(id) {
  const a = abierto(id) || db.q("SELECT * FROM supplier_alerts WHERE dispenser_id=? AND done_at > ? ORDER BY id DESC LIMIT 1").get(id, Date.now() - 20000);
  return vista(a);
}
const recientes = (n = 8) => db.q('SELECT * FROM supplier_alerts ORDER BY id DESC LIMIT ?').all(n).map(vista);
const datos = () => ({ nombre: P.nombre, canal: P.canal, telefono: P.telefono, correo: P.correo, umbral: cfg.LOW_LEVEL });

module.exports = { conectar, telemetria, tick, actual, recientes, datos };

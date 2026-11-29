'use strict';
/*
  PROVEEDOR DE AGUA (simulado): avisos por nivel bajo, plan semanal y visita de reabastecimiento
  -------------------------------------------------------------------------------------------
  Aviso por nivel bajo:
    1. El sensor de nivel del depósito principal mide < 20 % y el ESP32 lo reporta (telemetría firmada).
    2. El servidor le escribe al proveedor por WhatsApp y correo                       → «enviado»
    3. El proveedor responde que va en camino (llega en ~40 min)                       → «confirmado»
    4. Llega con el camión: el dispensador entra en MANTENIMIENTO, conecta la manguera → «en_sitio»
       y llena el depósito principal.
    5. El sensor marca lleno: se cierra la visita y el dispensador vuelve a vender      → «reabastecido»
  Plan semanal: además, el proveedor pasa en los días y la hora de cfg.REFILL_PLAN (por defecto L-M-V 7:00 a. m.).
  «Adelantar la llegada» (demostración): hace llegar ya al proveedor que va en camino, o adelanta la próxima visita.
  En producción, el paso 2 usaría un servicio real (por ejemplo WhatsApp Business API y un servidor de correo).
*/
const cfg = require('./config');
const { db } = require('./db');

const P = cfg.SUPPLIER; const PLAN = cfg.REFILL_PLAN;
let comando = () => false;     // lo conecta dispensers.init(): comando(id, accion, extra)
let ubicacion = () => '';
function conectar(fnComando, fnUbicacion) { comando = fnComando; ubicacion = fnUbicacion; }

const abierta = (id) => db.q("SELECT * FROM supplier_visits WHERE dispenser_id=? AND status<>'reabastecido' ORDER BY id DESC LIMIT 1").get(id);
const pct = (v) => Math.round(v * 100);
const MOTIVO = 'Reabastecimiento: el proveedor está llenando el depósito';

// Próxima visita del plan semanal (fecha local del servidor)
function proximaProgramada(desde = Date.now()) {
  const d = new Date(desde);
  for (let i = 0; i <= 7; i++) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, PLAN.hora, PLAN.minuto, 0, 0);
    if (PLAN.dias.includes(c.getDay()) && c.getTime() > desde) return c.getTime();
  }
  return null;
}
let siguientePlan = proximaProgramada();

function mensajeAviso(id, level) {
  const litros = Math.round(level * cfg.TANK_MAIN_ML / 100) / 10;
  const faltan = Math.round((1 - level) * cfg.TANK_MAIN_ML / 1000);
  return `AquaVida · Nivel bajo\nDispensador ${id} (${ubicacion(id)})\nDepósito principal: ${pct(level)} % (${litros} L de ${cfg.TANK_MAIN_ML / 1000} L)\n`
    + `Se necesitan unos ${faltan} L de agua potable. Responda para confirmar la visita.`;
}
function crear(id, kind, level, status, now) {
  const msg = kind === 'aviso' ? mensajeAviso(id, level)
    : `AquaVida · ${kind === 'programada' ? `Visita programada (${PLAN.texto})` : 'Visita adelantada'}\nDispensador ${id} (${ubicacion(id)})\nDepósito principal: ${pct(level)} %. Rellenar hasta el 100 %.`;
  db.q('INSERT INTO supplier_visits(dispenser_id, kind, level, status, message, created_at) VALUES(?,?,?,?,?,?)').run(id, kind, level, status, msg, now);
  db.q('INSERT INTO audit(user_id,event,detail,created_at) VALUES(NULL,?,?,?)')
    .run(kind === 'aviso' ? 'aviso_proveedor' : 'visita_proveedor', kind === 'aviso'
      ? `${id}: aviso enviado a ${P.nombre} por ${P.canal} (depósito al ${pct(level)} %)`
      : `${id}: visita ${kind} del proveedor (depósito al ${pct(level)} %)`, now);
  return abierta(id);
}
function llegar(v, now) {
  db.q("UPDATE supplier_visits SET status='en_sitio', arrived_at=? WHERE id=?").run(now, v.id);
  comando(v.dispenser_id, 'mantenimiento_on', { motivo: MOTIVO });
}
function cerrar(v, now) {
  db.q("UPDATE supplier_visits SET status='reabastecido', done_at=? WHERE id=?").run(now, v.id);
}

// Telemetría del ESP32: abre el aviso al bajar del umbral y cierra la visita cuando el depósito queda lleno.
function telemetria(id, level, maint) {
  const now = Date.now(); const v = abierta(id);
  if (level < cfg.LOW_LEVEL && !v) crear(id, 'aviso', level, 'enviado', now);
  // (si el proveedor acaba de llegar y aún conecta la manguera, la visita sigue aunque el depósito ya esté lleno)
  else if (v && level >= 0.99 && !(v.status === 'en_sitio' && !v.fill_at)) {
    cerrar(v, now);
    if (v.status === 'en_sitio' && maint === MOTIVO) comando(id, 'mantenimiento_off');
  }
}

// Avanza la visita (cada 200 ms): respuesta, llegada, conexión de la manguera y plan semanal.
function tick(ids, nivel) {
  const now = Date.now();
  for (const v of db.q("SELECT * FROM supplier_visits WHERE status<>'reabastecido'").all()) {
    if (v.status === 'enviado' && now - v.created_at >= P.respuestaMs) {
      db.q("UPDATE supplier_visits SET status='confirmado', ack_at=?, eta_at=?, reply=? WHERE id=?")
        .run(now, now + P.llegadaMs, `Recibido. Salimos con el camión hacia ${v.dispenser_id}; llegamos en unos ${P.llegadaTexto}.`, v.id);
    } else if (v.status === 'confirmado' && now >= v.eta_at) llegar(v, now);
    else if (v.status === 'en_sitio' && !v.fill_at && now - v.arrived_at >= P.conexionMs) {
      db.q('UPDATE supplier_visits SET fill_at=? WHERE id=?').run(now, v.id);
      comando(v.dispenser_id, 'llenar', { rate: P.caudalMlS }); // manguera conectada: empieza a llenar
    }
  }
  if (siguientePlan && now >= siguientePlan) {
    for (const id of ids) if (!abierta(id)) llegar(crear(id, 'programada', nivel(id), 'en_sitio', now), now);
    siguientePlan = proximaProgramada(now);
  }
}

// «Adelantar la llegada»: el proveedor que va en camino llega ya; si no hay visita, se adelanta la próxima.
function adelantar(id, nivelActual) {
  const now = Date.now(); const v = abierta(id);
  if (v && v.status === 'en_sitio') return v;
  if (v) {
    if (v.status === 'enviado') db.q("UPDATE supplier_visits SET ack_at=?, reply=? WHERE id=?").run(now, `Recibido. Vamos para ${v.dispenser_id}.`, v.id);
    db.q("UPDATE supplier_visits SET status='confirmado', eta_at=? WHERE id=?").run(now, v.id);
    llegar(abierta(id), now);
    return abierta(id);
  }
  const nv = crear(id, 'adelantada', nivelActual, 'en_sitio', now); llegar(nv, now);
  return abierta(id);
}

// «Llenar al instante» (botón de prueba): cierra la visita abierta y, si era del proveedor, termina el mantenimiento.
function llenadoManual(id, maint) {
  const v = abierta(id); if (!v) return;
  cerrar(v, Date.now());
  if (v.status === 'en_sitio' && maint === MOTIVO) { comando(id, 'detener_llenado'); comando(id, 'mantenimiento_off'); }
}

function vista(v) {
  if (!v) return null;
  const now = Date.now();
  return { id: v.id, dispenser_id: v.dispenser_id, tipo: v.kind, nivel: v.level, estado: v.status, mensaje: v.message, respuesta: v.reply,
    creado: v.created_at, confirmado: v.ack_at, llega: v.eta_at, llego: v.arrived_at, llenando_desde: v.fill_at, reabastecido: v.done_at,
    llega_en_s: v.status === 'confirmado' && v.eta_at ? Math.max(0, Math.round((v.eta_at - now) / 1000)) : null,
    conectando: v.status === 'en_sitio' && !v.fill_at };
}
// Visita actual: la abierta o la última cerrada hace menos de 25 s (para mostrar «reabastecido» y la salida del camión).
function actual(id) {
  return vista(abierta(id) || db.q('SELECT * FROM supplier_visits WHERE dispenser_id=? AND done_at > ? ORDER BY id DESC LIMIT 1').get(id, Date.now() - 25000));
}
const recientes = (n = 8) => db.q('SELECT * FROM supplier_visits ORDER BY id DESC LIMIT ?').all(n).map(vista);
const datos = () => ({ nombre: P.nombre, canal: P.canal, telefono: P.telefono, correo: P.correo, umbral: cfg.LOW_LEVEL,
  llegada_texto: P.llegadaTexto, caudal_l_min: P.caudalMlS * 60 / 1000,
  plan: { texto: PLAN.texto, dias: PLAN.dias, hora: PLAN.hora, minuto: PLAN.minuto, proxima: siguientePlan } });

module.exports = { conectar, telemetria, tick, adelantar, llenadoManual, actual, recientes, datos, MOTIVO };

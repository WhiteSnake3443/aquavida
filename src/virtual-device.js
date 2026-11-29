'use strict';
/*
  DISPENSADOR VIRTUAL (simula el ESP32-S3 del prototipo)
  -----------------------------------------------------
  Se comunica con el servidor igual que lo haría el hardware real:
  - Cada mensaje va firmado con HMAC-SHA256 usando un secreto propio del dispensador.
  - Las autorizaciones llevan un nonce de un solo uso y vencen en 60 s (evita repeticiones).
  - Reporta progreso, finalización y telemetría (nivel y temperatura) con mensajes firmados.
  Para conectar el ESP32 real, el firmware debe implementar este mismo protocolo.
*/
const crypto = require('node:crypto');
const cfg = require('./config');

const canon = (o) => JSON.stringify(o, Object.keys(o).sort());
function sign(secret, payload) {
  const body = canon(payload);
  return { body, sig: crypto.createHmac('sha256', Buffer.from(secret, 'hex')).update(body).digest('base64url') };
}
function verify(secret, msg) {
  if (!msg || typeof msg.body !== 'string' || typeof msg.sig !== 'string') return null;
  const expected = crypto.createHmac('sha256', Buffer.from(secret, 'hex')).update(msg.body).digest();
  const got = Buffer.from(msg.sig, 'base64url');
  if (got.length !== expected.length || !crypto.timingSafeEqual(got, expected)) return null;
  try { return JSON.parse(msg.body); } catch { return null; }
}

class VirtualDevice {
  constructor(id, secret, uplink, state) {
    this.id = id; this.secret = secret; this.uplink = uplink;
    this.main = state.level_main; this.sec = state.level_sec; this.temp = state.temp; this.comp = false;
    this.seen = new Map(); this.job = null; this.seq = 0; this.clock = 0; this.lastTelemetry = 0;
  }
  send(payload) { this.uplink(this.id, sign(this.secret, { ...payload, dispenser: this.id, ts: Date.now(), seq: ++this.seq })); }

  // Mensaje de autorización enviado por el servidor
  receive(msg) {
    const p = verify(this.secret, msg);
    if (!p) return { ok: false, reason: 'firma_invalida' };
    if (p.type !== 'autorizacion' || p.dispenser !== this.id) return { ok: false, reason: 'destino_invalido' };
    if (typeof p.exp !== 'number' || Date.now() > p.exp) return { ok: false, reason: 'autorizacion_vencida' };
    if (this.seen.has(p.nonce)) return { ok: false, reason: 'autorizacion_repetida' };
    this.seen.set(p.nonce, p.exp);
    if (this.job) return { ok: false, reason: 'ocupado' };
    if (!cfg.VOLUMES.some((v) => v.ml === p.ml)) return { ok: false, reason: 'volumen_invalido' };
    const available = this.main * cfg.TANK_MAIN_ML + this.sec * cfg.TANK_SEC_ML;
    if (this.main < 0.02 || available < p.ml + 300) return { ok: false, reason: 'nivel_insuficiente' };
    this.job = { order: p.order, target: p.ml, real: 0, err: (Math.random() * 2 - 1) * 0.015, lastReport: 0 };
    return { ok: true };
  }

  // Comandos de mantenimiento firmados (reabastecer / simular nivel bajo)
  command(msg) {
    const p = verify(this.secret, msg);
    if (!p || p.type !== 'comando' || p.dispenser !== this.id || Date.now() > p.exp || this.seen.has(p.nonce)) return false;
    this.seen.set(p.nonce, p.exp);
    if (p.action === 'reabastecer') this.main = 1;
    else if (p.action === 'nivel_bajo') this.main = 0.14;
    else return false;
    this.send({ type: 'telemetria', level_main: this.main, level_sec: this.sec, temp: this.temp });
    return true;
  }

  get state() {
    if (this.job) return 'dispensando';
    if (this.main < 0.02) return 'fuera_de_servicio';
    return 'disponible';
  }

  tick(dt) {
    this.clock += dt;
    // La bomba principal repone el depósito secundario cuando baja del 90 %.
    const CO = cfg.COOLING;
    if (this.sec < 0.9 && this.main > 0) {
      const ml = Math.min(5000 / 60 * dt, this.main * cfg.TANK_MAIN_ML, (1 - this.sec) * cfg.TANK_SEC_ML);
      // El agua que entra del depósito principal está a temperatura ambiente y se mezcla con la fría.
      const v2 = this.sec * cfg.TANK_SEC_ML;
      if (ml > 0 && v2 + ml > 0) this.temp = (v2 * this.temp + ml * CO.ambiente) / (v2 + ml);
      this.main -= ml / cfg.TANK_MAIN_ML; this.sec += ml / cfg.TANK_SEC_ML;
    }
    // Termostato del compresor (DS18B20 → ESP32 → relé SSR): enfría el agua; enciende a ≥ 9.5 °C y apaga a 8.0 °C.
    // Corte anticongelante: a ≤ 2 °C el compresor se apaga siempre, así el agua nunca llega a congelarse.
    if (this.sec > 0.10 && this.temp > CO.minimo) {
      if (!this.comp && this.temp >= CO.objetivo + CO.histeresis) this.comp = true;
      else if (this.comp && this.temp <= CO.objetivo) this.comp = false;
    } else this.comp = false;
    if (this.comp) this.temp = Math.max(CO.objetivo - 0.1, CO.minimo, this.temp - CO.enfriaCps * dt);
    else this.temp += (CO.ambiente - this.temp) * Math.min(1, CO.calientaCps * dt * 0.25);
    for (const [n, exp] of this.seen) if (exp < Date.now() - 60e3) this.seen.delete(n);

    const j = this.job;
    if (j) {
      const ml = cfg.FLOW_ML_S * dt;
      j.real += ml; this.sec = Math.max(0, this.sec - ml / cfg.TANK_SEC_ML);
      const measured = j.real / (1 + j.err);
      if (measured >= j.target) {
        const real = Math.round(j.target * (1 + j.err));
        this.job = null;
        this.send({ type: 'completado', order: j.order, ml: j.target, real_ml: real, pulses: Math.round(j.target / 1000 * 450) });
      } else if (this.clock - j.lastReport >= 0.4) {
        j.lastReport = this.clock;
        this.send({ type: 'progreso', order: j.order, ml: Math.floor(measured) });
      }
    }
    if (this.clock - this.lastTelemetry >= 2) {
      this.lastTelemetry = this.clock;
      this.send({ type: 'telemetria', level_main: this.main, level_sec: this.sec, temp: this.temp, compresor: this.comp });
    }
  }
}

module.exports = { VirtualDevice, sign, verify };

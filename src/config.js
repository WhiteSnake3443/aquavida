'use strict';
// Configuración central. Los secretos se generan solos la primera vez en data/secrets.json
// (esa carpeta está en .gitignore: nunca se sube al repositorio).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const PORT = Number(process.env.PORT) || 3000;
const VAULT_PORT = Number(process.env.VAULT_PORT) || 4100;
const PRODUCTION = process.env.NODE_ENV === 'production';

function loadSecrets() {
  const file = path.join(DATA_DIR, 'secrets.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const hex = () => crypto.randomBytes(32).toString('hex');
  const s = {
    dataKey: hex(),        // cifra los secretos 2FA
    vaultKey: hex(),       // cifra los números de tarjeta dentro de la bóveda simulada
    vaultApiKey: crypto.randomBytes(32).toString('base64url'), // servidor ↔ bóveda
    devices: { 'AV-01': hex(), 'AV-02': hex() },               // servidor ↔ dispensadores (HMAC)
  };
  fs.writeFileSync(file, JSON.stringify(s, null, 2), { mode: 0o600 });
  return s;
}

module.exports = Object.freeze({
  ROOT, DATA_DIR, PORT, VAULT_PORT, PRODUCTION,
  // Sólo escucha en la propia computadora; no queda expuesto a la red.
  HOST: process.env.HOST || '127.0.0.1',
  APP_ORIGIN: process.env.APP_ORIGIN || `http://localhost:${PORT}`,
  VAULT_ORIGIN: process.env.VAULT_ORIGIN || `http://localhost:${VAULT_PORT}`,
  VAULT_INTERNAL: `http://127.0.0.1:${VAULT_PORT}`,
  // Modo demostración: muestra las cuentas de prueba en la pantalla de inicio de sesión.
  DEMO_MODE: process.env.DEMO_MODE !== '0' && !PRODUCTION,

  SESSION_IDLE_MS: 30 * 60e3,     // cierre por inactividad
  SESSION_ABS_MS: 8 * 3600e3,     // duración máxima de una sesión
  REAUTH_MS: 10 * 60e3,           // acciones sensibles piden contraseña si pasaron 10 min
  PENDING_2FA_MS: 5 * 60e3,
  LOCK_AFTER: 5,                  // intentos fallidos antes de bloquear la cuenta
  LOCK_MS: 15 * 60e3,

  RECHARGE_MIN: 5000,             // RD$50 (montos en centavos)
  RECHARGE_MAX: 200000,           // RD$2,000 por recarga
  RECHARGE_DAILY_MAX: 500000,     // RD$5,000 cada 24 h
  MAX_CARDS: 5,

  VOLUMES: [
    { ml: 250, price_cents: 500 },
    { ml: 500, price_cents: 800 },
    { ml: 750, price_cents: 1200 },
  ],
  BOTTLE_ML: 500,
  PET_G: 12,
  COMMUNITY_BASE_ML: 3420000,     // 3,420 L de referencia (Planificación, sección 7.3)

  TANK_MAIN_ML: 25000,
  TANK_SEC_ML: 8000,
  FLOW_ML_S: 2000 / 60,           // 2 L/min
  SIM_SPEED: Math.min(10, Math.max(0.25, Number(process.env.SIM_VELOCIDAD) || 1)),
  // Sistema de enfriamiento del depósito secundario (mismos valores que el modelo 3D v2)
  // Se vende agua FRÍA: el compresor la enfría hasta 8 °C. minimo = corte anticongelante (nunca baja de 2 °C; el agua se congela a 0 °C).
  // calientaCps = ganancia de calor natural del ambiente cuando el compresor está apagado (no hay calentador).
  COOLING: { ambiente: 26.4, objetivo: 8.0, histeresis: 1.5, minimo: 2.0, enfriaCps: 0.45, calientaCps: 0.015 },
  // Proveedor de agua (de prueba). Cuando el depósito principal baja del 20 % se le avisa por WhatsApp y correo (simulados).
  // Tiempos reales: confirma por WhatsApp y llega en unos 40 minutos. En la demostración se puede «Adelantar la llegada».
  // Al llegar: el dispensador entra en mantenimiento, el repartidor conecta la manguera (~12 s en la animación)
  // y llena el depósito principal a 30 L/min; al llenarse, el sensor de nivel cierra la visita y sale de mantenimiento.
  LOW_LEVEL: 0.20,
  SUPPLIER: {
    nombre: 'Distribuidora Agua Clara (prueba)', canal: 'WhatsApp y correo',
    telefono: '+1 809 555 0142', correo: 'pedidos@aguaclara.test',
    respuestaMs: 8000, llegadaMs: 40 * 60e3, llegadaTexto: '40 minutos',
    conexionMs: 12000, caudalMlS: 500,
  },
  // Reabastecimiento programado cada semana (además de los avisos por nivel bajo).
  // dias: 0 = domingo … 6 = sábado. Por defecto: lunes, miércoles y viernes a las 7:00 a. m.
  REFILL_PLAN: { dias: [1, 3, 5], hora: 7, minuto: 0, texto: 'Lunes, miércoles y viernes a las 7:00 a. m.' },
  CODE_TTL_MS: 120e3,
  CODE_RESERVE_MS: 180e3,

  secrets: loadSecrets(),
});

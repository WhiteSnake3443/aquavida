'use strict';
// Cliente servidor-a-servidor hacia la bóveda de pagos (usa la llave secreta; el navegador nunca la ve).
const cfg = require('./config');

async function vault(method, p, body) {
  let res;
  try {
    res = await fetch(cfg.VAULT_INTERNAL + p, {
      method,
      headers: { Authorization: `Bearer ${cfg.secrets.vaultApiKey}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    const e = new Error('El procesador de pagos no respondió. Intenta de nuevo.'); e.status = 502; e.expose = true; throw e;
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'Error del procesador'); e.status = res.status; e.vault = true; throw e; }
  return data;
}
module.exports = { vault };

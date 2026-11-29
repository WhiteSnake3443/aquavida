'use strict';
// Punto de entrada: inicia la bóveda de pagos simulada (4100) y la plataforma AquaVida (3000).
const cfg = require('./src/config');
const sec = require('./src/security');
const { createVaultApp } = require('./src/vault');
const { ensureSeed } = require('./src/seed');
const { createApp } = require('./src/app');
const dispensers = require('./src/dispensers');

(async () => {
  await sec.init();
  const vaultServer = createVaultApp().listen(cfg.VAULT_PORT, cfg.HOST);
  await new Promise((r) => vaultServer.once('listening', r));
  const seeded = await ensureSeed();
  dispensers.init();
  createApp().listen(cfg.PORT, cfg.HOST, () => {
    console.log('');
    console.log('  AquaVida · plataforma en MODO DE PRUEBA');
    console.log(`  App:        ${cfg.APP_ORIGIN}`);
    console.log(`  Simulador:  ${cfg.APP_ORIGIN}/simulador`);
    console.log(`  Bóveda:     ${cfg.VAULT_ORIGIN} (procesador de pagos simulado)`);
    if (seeded) console.log('  Se crearon las cuentas de prueba (ver CUENTAS-DE-PRUEBA.md).');
    console.log('  Ctrl+C para detener.');
    console.log('');
  });
})().catch((e) => { console.error('No se pudo iniciar:', e.message); process.exit(1); });

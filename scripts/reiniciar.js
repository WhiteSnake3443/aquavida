'use strict';
// Borra las bases de datos de prueba (conserva los secretos) para empezar de cero.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..', 'data');
let n = 0;
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (/^(aquavida|boveda)\.db(-wal|-shm)?$/.test(f)) { fs.rmSync(path.join(dir, f)); n++; }
}
console.log(n ? 'Datos de prueba borrados. Ejecuta "npm start" para crear las cuentas de nuevo.' : 'No había datos que borrar.');

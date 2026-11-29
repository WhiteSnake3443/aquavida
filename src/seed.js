'use strict';
// Carga los datos de prueba la primera vez que se inicia (base de datos vacía).
const crypto = require('node:crypto');
const cfg = require('./config');
const { db } = require('./db');
const sec = require('./security');
const vault = require('./vault');
const { CUENTAS } = require('./cuentas-prueba');

async function ensureSeed() {
  if (db.q('SELECT COUNT(*) AS n FROM dispensers').get().n === 0) {
    db.q('INSERT INTO dispensers(id,name,location,level_main,level_sec,temp,uses,ml_total) VALUES(?,?,?,?,?,?,?,?)').run('AV-01', 'AquaVida AV-01', 'Edificio I', 0.62, 0.9, 26.4, 0, 0);
    db.q('INSERT INTO dispensers(id,name,location,level_main,level_sec,temp,uses,ml_total) VALUES(?,?,?,?,?,?,?,?)').run('AV-02', 'AquaVida AV-02', 'Edificio II', 0.18, 0.9, 26.1, 0, 0);
  }
  if (db.q('SELECT COUNT(*) AS n FROM users').get().n > 0) return false;

  const now = Date.now(); const day = 864e5;
  const exp = new Date(); const expYear = exp.getFullYear() + 3;
  for (const c of CUENTAS) {
    const hash = await sec.hashPassword(c.password);
    const id = Number(db.q('INSERT INTO users(email,name,pw_hash,role,balance_cents,is_test,created_at) VALUES(?,?,?,?,?,1,?)')
      .run(c.email, c.name, hash, c.role, 0, now - 20 * day).lastInsertRowid);
    for (const t of c.tarjetas) {
      const tk = vault.storeToken({ customer: id, number: t.number, expMonth: 12, expYear, holder: t.holder });
      db.q('INSERT INTO cards(user_id,token,brand,last4,exp_month,exp_year,holder,created_at) VALUES(?,?,?,?,?,?,?,?)')
        .run(id, tk.token, tk.brand, tk.last4, tk.exp_month, tk.exp_year, tk.holder, now - 15 * day);
    }
    let bal = 0;
    const add = (kind, cents, description, when, ref = null) => {
      bal += cents;
      db.q('INSERT INTO ledger(user_id,kind,amount_cents,balance_after,ref,description,created_at) VALUES(?,?,?,?,?,?,?)')
        .run(id, kind, cents, bal, ref, description, when);
    };
    if (c.historial) {
      add('recarga', 20000, 'Visa •••• 4242', now - 6 * day);
      let ml = 0; let i = 0;
      for (const v of [750, 750, 500, 500, 250, 250]) {
        const price = cfg.VOLUMES.find((x) => x.ml === v).price_cents;
        const when = now - (6 - i) * day + 3600e3 * (2 + i); const oid = 'ped_' + sec.tok(12);
        const disp = i % 2 ? 'AV-02' : 'AV-01'; const real = Math.round(v * (1 + (((i * 37) % 21) - 10) / 1000));
        add('compra', -price, `${v} mL · ${disp}`, when, oid);
        db.q("INSERT INTO orders(id,user_id,dispenser_id,ml,price_cents,status,dispensed_ml,real_ml,pulses,idem_key,created_at,updated_at) VALUES(?,?,?,?,?,'completado',?,?,?,?,?,?)")
          .run(oid, id, disp, v, price, v, real, Math.round(v / 1000 * 450), crypto.randomUUID(), when, when + 20000);
        db.q('UPDATE dispensers SET uses = uses + 1, ml_total = ml_total + ? WHERE id=?').run(real, disp);
        ml += v; i++;
      }
      db.q('UPDATE users SET ml_total=? WHERE id=?').run(ml, id);
    } else if (c.saldo > 0) {
      add(c.tarjetas.length && c.saldo >= 50 ? 'recarga' : 'ajuste', c.saldo * 100, c.saldo >= 50 ? `${c.tarjetas[0]?.number.startsWith('5') ? 'Mastercard •••• 4444' : 'Saldo inicial de prueba'}` : 'Saldo inicial de prueba', now - 3 * day);
    }
    db.q('UPDATE users SET balance_cents=? WHERE id=?').run(bal, id);
    if (bal !== c.saldo * 100) throw new Error(`Saldo de prueba inconsistente para ${c.email}`);
  }
  return true;
}
module.exports = { ensureSeed };

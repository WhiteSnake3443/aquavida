'use strict';
// Primitivas de seguridad: contraseñas (scrypt), cifrado (AES-256-GCM), 2FA (TOTP RFC 6238),
// comparaciones de tiempo constante y validación de datos.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

// Parámetros mínimos de OWASP para scrypt: N=2^17, r=8, p=1 (128 MiB por cálculo).
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, keylen: 32, maxmem: 256 * 1024 * 1024 };

// Limita cuántos hashes se calculan a la vez para que un ataque de muchos inicios de sesión
// no agote la memoria del servidor.
let active = 0;
const waiting = [];
async function limited(fn) {
  while (active >= 2) await new Promise((r) => waiting.push(r));
  active++;
  try { return await fn(); }
  finally { active--; const next = waiting.shift(); if (next) next(); }
}

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = await limited(() => scrypt(String(pw).normalize('NFKC'), salt, SCRYPT.keylen,
    { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: SCRYPT.maxmem }));
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${h.toString('base64')}`;
}
async function verifyPassword(pw, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, s, h] = parts;
  const expected = Buffer.from(h, 'base64');
  const got = await limited(() => scrypt(String(pw).normalize('NFKC'), Buffer.from(s, 'base64'), expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem }));
  return crypto.timingSafeEqual(expected, got);
}
// Hash de relleno: se verifica contra él cuando el correo no existe, para que la respuesta tarde lo mismo
// y no revele qué correos están registrados.
let DUMMY_HASH = null;
async function init() { DUMMY_HASH = await hashPassword(crypto.randomBytes(24).toString('hex')); }
const dummyHash = () => DUMMY_HASH;

const COMMON = ['password', 'contraseña', 'contrasena', '123456', '1234567890', 'qwerty', 'qwertyuiop',
  'iloveyou', 'abc123', 'letmein', 'welcome', 'aquavida', 'uce2026', 'admin123', 'password1', '11111111',
  'asdfghjk', 'zxcvbnm', 'dominicana', 'estudiante'];
function passwordProblem(pw, email = '') {
  if (typeof pw !== 'string') return 'Escribe una contraseña.';
  if (pw.length < 10) return 'La contraseña debe tener al menos 10 caracteres.';
  if (pw.length > 128) return 'La contraseña no puede pasar de 128 caracteres.';
  const low = pw.toLowerCase();
  if (COMMON.some((c) => low === c || (c.length >= 6 && low.includes(c)))) return 'Esa contraseña es muy común. Elige otra.';
  const local = String(email).split('@')[0].toLowerCase();
  if (local.length >= 4 && low.includes(local)) return 'No uses tu correo dentro de la contraseña.';
  if (new Set(pw).size < 5) return 'Usa más variedad de caracteres.';
  return null;
}

const tok = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
function safeEqual(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y) && String(a).length === String(b).length;
}

function encrypt(keyHex, plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
  const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString('base64')).join('.');
}
function decrypt(keyHex, packed) {
  const [iv, tag, ct] = String(packed).split('.').map((x) => Buffer.from(x, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}

// ---- TOTP (Google Authenticator, Microsoft Authenticator, Authy…) ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) {
    val = ((val << 8) | b) & 0xffff; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32decode(s) {
  let bits = 0, val = 0; const out = [];
  for (const ch of String(s).replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(ch); if (i < 0) continue;
    val = ((val << 5) | i) & 0xffff; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function totpAt(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
// Devuelve el paso aceptado (para impedir reutilizar el mismo código) o null.
function totpVerify(secret, code, lastStep) {
  if (!/^\d{6}$/.test(String(code))) return null;
  const now = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) {
    const st = now + d;
    if (lastStep != null && st <= lastStep) continue;
    if (crypto.timingSafeEqual(Buffer.from(totpAt(secret, st)), Buffer.from(String(code)))) return st;
  }
  return null;
}
const newTotpSecret = () => b32encode(crypto.randomBytes(20));

// ---- Validación de datos de entrada ----
function cleanEmail(v) {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>"']{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/.test(e)) return null;
  return e;
}
function cleanName(v) {
  if (typeof v !== 'string') return null;
  const n = v.trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 60 || !/^[\p{L}][\p{L}\s.'-]*$/u.test(n)) return null;
  return n;
}

module.exports = {
  init, dummyHash, hashPassword, verifyPassword, passwordProblem,
  tok, sha256, safeEqual, encrypt, decrypt,
  totpAt, totpVerify, newTotpSecret,
  cleanEmail, cleanName,
};

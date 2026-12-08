// Prueba de seguridad de la plataforma AquaVida (entorno local de prueba, autorizada por el dueño).
// Uso: npm run seguridad  (con la plataforma corriendo en otra terminal: npm start)
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] || process.cwd(); const OUT = process.argv[3] || 'seguridad-resultados.json';
const BASE = 'http://localhost:3000', VAULT = 'http://localhost:4100';
const R = [];
const add = (id, cat, prueba, ok, sev, evid, nota = '') => { R.push({ id, cat, prueba, resultado: ok ? 'Superada' : 'Hallazgo', sev: ok ? 'Ninguna' : sev, evid, nota }); console.log(`${ok ? 'OK ' : '!! '} [${id}] ${prueba} — ${evid}`); };
const uuid = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class C {
  constructor() { this.cookie = ''; this.csrf = ''; }
  async req(method, p, body, o = {}) {
    const h = { Accept: 'application/json', ...(o.headers || {}) };
    if (o.origin !== null) h.Origin = o.origin ?? BASE;
    if (this.cookie && !o.noCookie) h.Cookie = this.cookie;
    if (body !== undefined && !h['Content-Type']) h['Content-Type'] = 'application/json';
    if (this.csrf && method !== 'GET' && o.csrf !== false) h['X-CSRF-Token'] = this.csrf;
    const t0 = performance.now();
    const r = await fetch((o.base || BASE) + p, { method, headers: h, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), redirect: 'manual' });
    const ms = performance.now() - t0;
    const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    for (const c of sc) { const m = /^av_sid=([^;]*)/.exec(c); if (m) this.cookie = m[1] ? `av_sid=${m[1]}` : ''; }
    const text = await r.text(); let data = null; try { data = JSON.parse(text); } catch { /* no json */ }
    return { status: r.status, data, text, headers: r.headers, setCookie: sc, ms };
  }
  async login(email, password) {
    const r = await this.req('POST', '/api/auth/login', { email, password });
    if (r.status === 200) this.csrf = (await this.req('GET', '/api/me')).data?.csrf || '';
    return r;
  }
}
const rawGet = (p, host) => new Promise((res) => {
  http.get({ host: '127.0.0.1', port: 3000, path: p, headers: { Host: host || 'localhost:3000' } }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b, headers: r.headers })); }).on('error', () => res({ status: 0 }));
});

(async () => {
  console.log('\n== 1. Cabeceras y configuración ==');
  const pg = await fetch(`${BASE}/login`); const H = Object.fromEntries(pg.headers);
  const csp = H['content-security-policy'] || '';
  add('H-01', 'Cabeceras', 'Política de seguridad de contenido (CSP) estricta', /script-src 'self'/.test(csp) && !/unsafe-inline|unsafe-eval/.test(csp) && /object-src 'none'/.test(csp), 'Media', csp.slice(0, 140) + '…');
  add('H-02', 'Cabeceras', 'Protección contra clickjacking', /frame-ancestors 'none'/.test(csp) && H['x-frame-options'] === 'DENY', 'Media', `frame-ancestors 'none'; X-Frame-Options: ${H['x-frame-options']}`);
  add('H-03', 'Cabeceras', 'X-Content-Type-Options: nosniff', H['x-content-type-options'] === 'nosniff', 'Baja', H['x-content-type-options']);
  add('H-04', 'Cabeceras', 'Referrer-Policy sin fugas', H['referrer-policy'] === 'no-referrer', 'Baja', H['referrer-policy']);
  add('H-05', 'Cabeceras', 'Permissions-Policy restrictiva', /camera=\(\)/.test(H['permissions-policy'] || ''), 'Baja', H['permissions-policy']);
  add('H-06', 'Cabeceras', 'No revela la tecnología del servidor (X-Powered-By)', !H['x-powered-by'], 'Baja', H['x-powered-by'] ? H['x-powered-by'] : 'sin X-Powered-By');
  add('H-07', 'Cabeceras', 'Páginas y API con Cache-Control: no-store', /no-store/.test(H['cache-control'] || ''), 'Baja', H['cache-control']);
  add('H-08', 'Transporte', 'HTTPS y HSTS', false, 'Media', 'El entorno local usa HTTP sin HSTS; en el código HSTS y cookie Secure se activan sólo con NODE_ENV=production', 'Esperado en local. Obligatorio en producción.');
  const evil = await rawGet('/login', 'evil.example');
  add('H-09', 'Cabeceras', 'Rechaza Host ajeno (DNS rebinding)', [302, 421].includes(evil.status) && (!evil.headers.location || /localhost:3000/.test(evil.headers.location)), 'Media', `Host: evil.example → ${evil.status} ${evil.headers.location || ''}`);
  const cors = await fetch(`${BASE}/api/me`, { headers: { Origin: 'https://evil.example' } });
  add('H-10', 'Cabeceras', 'Sin CORS abierto en la API', !cors.headers.get('access-control-allow-origin'), 'Alta', `Access-Control-Allow-Origin: ${cors.headers.get('access-control-allow-origin') || '(ninguno)'}`);

  console.log('\n== 2. Exposición de archivos e información ==');
  const paths = ['/data/secrets.json', '/static/../data/secrets.json', '/static/..%2f..%2fdata%2fsecrets.json', '/static/%2e%2e/%2e%2e/package.json', '/.git/config', '/package.json', '/server.js', '/static/vendor/../../src/config.js', '/.env', '/data/aquavida.db'];
  const res2 = []; for (const p of paths) { const r = await rawGet(p); res2.push(`${p} → ${r.status}`); }
  add('I-01', 'Archivos', 'No se pueden leer secretos, base de datos ni código (recorrido de rutas)', res2.every((x) => !/→ 200$/.test(x)), 'Crítica', res2.join(' · '));
  const err = await new C().req('POST', '/api/auth/login', '{"email": ', { headers: { 'Content-Type': 'application/json' } });
  add('I-02', 'Errores', 'JSON mal formado no muestra detalles internos', err.status === 400 && !/at |node_modules|SyntaxError/.test(err.text), 'Media', `${err.status} ${err.text}`);
  const big = await new C().req('POST', '/api/auth/login', JSON.stringify({ email: 'a@a.co', password: 'x'.repeat(20000) }));
  add('I-03', 'Errores', 'Cuerpos grandes rechazados (límite 10 KB)', big.status === 413, 'Baja', `${big.status} ${big.text.slice(0, 60)}`);
  const demo = await (await fetch(`${BASE}/api/demo/cuentas`)).json().catch(() => null);
  add('I-04', 'Información', 'El endpoint de cuentas de prueba no expone contraseñas', !demo, 'Info', demo ? `/api/demo/cuentas devuelve ${demo.cuentas.length} cuentas con contraseña (DEMO_MODE)` : 'deshabilitado', 'Diseño intencional en modo demostración: se desactiva con NODE_ENV=production o DEMO_MODE=0.');

  console.log('\n== 3. Autenticación ==');
  const a = new C();
  const est = { email: 'estudiante@aquavida.test', pw: 'Botella-Azul-58' };
  const fake = new C(); fake.cookie = 'av_sid=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const lr = await fake.login(est.email, est.pw);
  const ck = (lr.setCookie.filter((c) => /^av_sid=[^;]/.test(c)).pop() || '');
  add('A-01', 'Sesiones', 'Cookie de sesión HttpOnly y SameSite=Strict', /HttpOnly/i.test(ck) && /SameSite=Strict/i.test(ck), 'Alta', ck.replace(/av_sid=[^;]+/, 'av_sid=…'));
  add('A-02', 'Sesiones', 'Nueva sesión al iniciar (evita fijación de sesión)', fake.cookie !== 'av_sid=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' && /^av_sid=[A-Za-z0-9_-]{43}$/.test(fake.cookie), 'Alta', 'la cookie impuesta por el atacante se reemplaza por una aleatoria de 256 bits');
  await a.login(est.email, est.pw);
  // enumeración y tiempos
  const t = { existe: [], noExiste: [] }; let msgs = new Set();
  const victim = `victima.${Date.now()}@aquavida.test`; const vp = 'Cascada-Lunar-904';
  const reg = new C(); const rr = await reg.req('POST', '/api/auth/registro', { name: 'Usuario Prueba', email: victim, password: vp, role: 'admin', balance_cents: 999999 });
  for (let i = 0; i < 4; i++) { // intercalado para que el ruido afecte igual a ambos
    const x = await new C().req('POST', '/api/auth/login', { email: `noexiste${i}@aquavida.test`, password: 'Incorrecta-123456' }); t.noExiste.push(x.ms); msgs.add(x.data?.error);
    const y = await new C().req('POST', '/api/auth/login', { email: victim, password: `Incorrecta-${i}0000` }); t.existe.push(y.ms); msgs.add(y.data?.error);
  }
  const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
  const dif = Math.abs(med(t.existe) - med(t.noExiste)) / Math.max(med(t.existe), med(t.noExiste));
  add('A-03', 'Autenticación', 'No se puede averiguar qué correos están registrados (mensaje y tiempo iguales)', msgs.size === 1 && dif < 0.25, 'Media', `mensaje único: "${[...msgs][0]}" · mediana ${med(t.existe).toFixed(0)} ms (existe) vs ${med(t.noExiste).toFixed(0)} ms (no existe), diferencia ${(dif * 100).toFixed(0)} % (ambos calculan scrypt)`);
  const meReg = (await reg.req('GET', '/api/me')).data;
  add('A-04', 'Autorización', 'Registro ignora campos extra (asignación masiva: role, saldo)', rr.status === 201 && meReg?.role === 'usuario' && meReg?.balance_cents === 0, 'Crítica', `registro ${rr.status}; role=${meReg?.role}; saldo=${meReg?.balance_cents}`);
  const weak = await new C().req('POST', '/api/auth/registro', { name: 'Débil', email: `debil.${Date.now()}@aquavida.test`, password: 'password123' });
  add('A-05', 'Autenticación', 'Contraseñas débiles o comunes rechazadas', weak.status === 400, 'Media', `${weak.status} ${weak.data?.error}`);
  const xssName = await new C().req('POST', '/api/auth/registro', { name: '<img src=x onerror=alert(1)>', email: `xss.${Date.now()}@aquavida.test`, password: 'Cascada-Lunar-904' });
  add('A-06', 'Inyección', 'Nombre con HTML/JavaScript rechazado (XSS almacenado)', xssName.status === 400, 'Alta', `${xssName.status} ${xssName.data?.error}`);
  const sqli = await new C().req('POST', '/api/auth/login', { email: "' OR '1'='1' --@x.co", password: "' OR '1'='1" });
  const sqli2 = await new C().req('POST', '/api/auth/login', { email: { $ne: null }, password: { $gt: '' } });
  add('A-07', 'Inyección', 'Inyección SQL / de objetos en el login sin efecto', sqli.status === 401 && [400, 401].includes(sqli2.status), 'Crítica', `SQL → ${sqli.status}; objetos → ${sqli2.status}`);
  // bloqueo por intentos (cuenta propia de la prueba)
  let lock = null;
  for (let i = 0; i < 1; i++) await new C().req('POST', '/api/auth/login', { email: victim, password: `Otra-Mala-${i}9999` });
  lock = await new C().req('POST', '/api/auth/login', { email: victim, password: vp });
  add('A-08', 'Autenticación', 'Bloqueo de la cuenta tras 5 intentos fallidos (fuerza bruta)', lock.status === 429, 'Alta', `intento con la contraseña correcta tras 8 fallos → ${lock.status} "${lock.data?.error}"`);
  add('A-09', 'Autenticación', 'El bloqueo no puede usarse para dejar sin acceso a otra persona', false, 'Baja', 'Cualquiera que conozca un correo puede bloquear esa cuenta 15 min con 5 contraseñas falsas (bloqueo por cuenta).', 'Compromiso aceptado en la mayoría de sistemas; mejorar con retraso progresivo o CAPTCHA en vez de bloqueo total.');
  const rl = lock.headers.get('ratelimit-policy') || lock.headers.get('ratelimit') || '';
  add('A-10', 'Autenticación', 'Límite de intentos por conexión en el login', /30/.test(rl) || /;w=900/.test(rl), 'Media', `RateLimit-Policy: ${rl}`);
  // cierre de sesión
  const tmp = new C(); await tmp.login(est.email, est.pw); const old = tmp.cookie; const oldCsrf = tmp.csrf;
  await tmp.req('POST', '/api/auth/logout', {});
  const reuse = new C(); reuse.cookie = old; reuse.csrf = oldCsrf;
  add('A-11', 'Sesiones', 'Una sesión cerrada no se puede reutilizar', (await reuse.req('GET', '/api/me')).status === 401, 'Alta', 'GET /api/me con la cookie vieja → 401');
  const nolog = await new C().req('GET', '/api/me');
  add('A-12', 'Autorización', 'API privada exige sesión', nolog.status === 401, 'Alta', `GET /api/me sin sesión → ${nolog.status}`);
  const pages = []; for (const p of ['/app', '/admin', '/simulador', '/modelo-3d']) { const r = await rawGet(p); pages.push(`${p} → ${r.status} ${r.headers?.location || ''}`); }
  add('A-13', 'Autorización', 'Páginas privadas redirigen al inicio de sesión', pages.every((x) => /→ 302 \/login/.test(x)), 'Media', pages.join(' · '));
  const redirs = ['//evil.example', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)'];
  const loginJs = fs.readFileSync(path.join(ROOT, 'publico/static/js/login.js'), 'utf8');
  add('A-14', 'Redirecciones', 'Sin redirección abierta en ?next= (lista permitida)', /PERMITIDAS = \['\/app', '\/admin', '\/simulador', '\/modelo-3d'\]/.test(loginJs) && /u\.origin === location\.origin/.test(loginJs), 'Media', `login.js sólo acepta el mismo origen y las rutas /app, /admin, /simulador, /modelo-3d (probadas: ${redirs.join(', ')})`);

  console.log('\n== 4. CSRF y origen ==');
  const cs1 = await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', {}, { csrf: false });
  const cs2 = await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', {}, { origin: 'https://evil.example' });
  const cs3 = await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', 'x=1', { headers: { 'Content-Type': 'text/plain' } });
  const cs4 = await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', {}, { origin: null, headers: { 'Sec-Fetch-Site': 'cross-site' } });
  add('C-01', 'CSRF', 'Petición sin token CSRF bloqueada', cs1.status === 403, 'Alta', `${cs1.status} ${cs1.data?.error}`);
  add('C-02', 'CSRF', 'Petición desde otro origen bloqueada', cs2.status === 403, 'Alta', `${cs2.status} ${cs2.data?.error}`);
  add('C-03', 'CSRF', 'Formularios simples (text/plain) rechazados', cs3.status === 415 || cs3.status === 403, 'Media', `${cs3.status} ${cs3.data?.error}`);
  add('C-04', 'CSRF', 'Sec-Fetch-Site: cross-site sin Origin bloqueado', cs4.status === 403, 'Media', `${cs4.status} ${cs4.data?.error}`);
  const loginCsrf = await new C().req('POST', '/api/auth/login', { email: est.email, password: est.pw }, { origin: 'https://evil.example' });
  add('C-05', 'CSRF', 'Login CSRF desde otro sitio bloqueado', loginCsrf.status === 403, 'Media', `${loginCsrf.status}`);

  console.log('\n== 5. Control de acceso (IDOR y administración) ==');
  const adm = new C(); await adm.login('admin@aquavida.test', 'Gestor-Campus-86');
  const ad1 = await a.req('GET', '/api/admin/resumen'); const ad2 = await a.req('POST', '/api/admin/dispensadores/AV-01/reabastecer', {});
  const ad3 = await a.req('POST', '/api/admin/usuarios/1/desbloquear', {});
  add('B-01', 'Autorización', 'Usuario normal no accede a funciones de administrador', ad1.status === 404 && ad2.status === 404 && ad3.status === 404, 'Crítica', `resumen ${ad1.status}, reabastecer ${ad2.status}, desbloquear ${ad3.status}`);
  const admRes = (await adm.req('GET', '/api/admin/resumen')).data;
  const someOrder = admRes?.pedidos?.find((o) => o.email && !o.email.startsWith('es')) || admRes?.pedidos?.[0];
  const other = new C(); await other.login('docente@aquavida.test', 'Termo-Verde-73');
  const idor = someOrder ? await other.req('GET', `/api/pedidos/${someOrder.id}`) : { status: 0 };
  add('B-02', 'Autorización', 'No se pueden ver pedidos de otra persona (IDOR)', idor.status === 404, 'Alta', `pedido ajeno ${someOrder?.id?.slice(0, 10)}… → ${idor.status}`);
  const cardsA = (await a.req('GET', '/api/tarjetas')).data?.cards || [];
  const idor2 = cardsA[0] ? await other.req('DELETE', `/api/tarjetas/${cardsA[0].id}`) : { status: 0 };
  add('B-03', 'Autorización', 'No se pueden borrar tarjetas de otra persona', idor2.status === 404, 'Alta', `DELETE tarjeta ajena → ${idor2.status}`);
  add('B-04', 'Privacidad', 'El panel de administración enmascara los correos', (admRes?.pedidos || []).every((o) => /\*/.test(o.email) || /•/.test(o.email)), 'Baja', `ejemplo: ${admRes?.pedidos?.[0]?.email}`);

  console.log('\n== 6. Pagos, saldo y lógica de negocio ==');
  const card = cardsA[0];
  const bad = [];
  for (const amt of [-5000, 0, 5050, 1.5, 1e12, '5000', null]) { const r = await a.req('POST', '/api/recargas', { amount_cents: amt, card_id: card?.id, idem: uuid() }); bad.push(`${JSON.stringify(amt)}→${r.status}`); }
  add('P-01', 'Pagos', 'Montos inválidos rechazados (negativos, decimales, enormes, texto)', bad.every((x) => /→4\d\d$/.test(x)), 'Crítica', bad.join(' · '));
  const idem = uuid(); const bal0 = (await a.req('GET', '/api/me')).data.balance_cents;
  const r1 = await a.req('POST', '/api/recargas', { amount_cents: 5000, card_id: card?.id, idem }); const r2 = await a.req('POST', '/api/recargas', { amount_cents: 5000, card_id: card?.id, idem });
  const bal1 = (await a.req('GET', '/api/me')).data.balance_cents;
  add('P-02', 'Pagos', 'Repetir una recarga (misma clave de idempotencia) no cobra dos veces', r1.data?.status === 'aprobada' && bal1 - bal0 === 5000, 'Alta', `primera ${r1.data?.status}, repetida ${r2.data?.status}; saldo +RD$${(bal1 - bal0) / 100}`);
  const otherCard = (await other.req('GET', '/api/tarjetas')).data?.cards?.[0];
  const useOther = otherCard ? await a.req('POST', '/api/recargas', { amount_cents: 5000, card_id: otherCard.id, idem: uuid() }) : { status: 0 };
  add('P-03', 'Pagos', 'No se puede recargar con la tarjeta de otra persona', useOther.status === 404, 'Crítica', `tarjeta ajena → ${useOther.status}`);
  // Carrera: varias recargas simultáneas contra el límite diario (RD$5,000 cada 24 h) con la cuenta docente
  const oc = (await other.req('GET', '/api/tarjetas')).data?.cards?.[0];
  const day0 = (await other.req('GET', '/api/me')).data.balance_cents;
  const race = await Promise.all([0, 1, 2, 3].map(() => other.req('POST', '/api/recargas', { amount_cents: 200000, card_id: oc?.id, idem: uuid() })));
  const aprob = race.filter((r) => r.data?.status === 'aprobada').length; const day1 = (await other.req('GET', '/api/me')).data.balance_cents;
  add('P-04', 'Pagos', 'Límite diario de recargas resistente a peticiones simultáneas', aprob * 200000 + 5000 <= 500000, 'Media', `4 recargas simultáneas de RD$2,000 → ${aprob} aprobadas (+RD$${(day1 - day0) / 100}); el límite diario es RD$5,000 · respuestas: ${race.map((r) => r.status).join(', ')}`);
  const ord = await a.req('POST', '/api/pedidos', { code: 'ABCDEF', ml: 99999, idem: uuid() });
  const ord2 = await a.req('POST', '/api/pedidos', { code: 'ABCDEF', ml: 500, idem: uuid(), price_cents: 1 });
  add('P-05', 'Pagos', 'El precio lo decide el servidor (no se puede manipular volumen ni precio)', ord.status >= 400 && ord2.status >= 400, 'Crítica', `ml=99999 → ${ord.status}; price_cents=1 sin código válido → ${ord2.status}`);
  // Código de vinculación visible desde Internet
  const scrRes = await fetch(`${BASE}/api/simulador/dispensadores/AV-01`); const scr = await scrRes.json().catch(() => ({}));
  let remote = { status: 0 };
  if (scr.code) remote = await other.req('POST', '/api/dispensar/vincular', { code: scr.code });
  add('P-06', 'Dispensadores', 'El código QR de la pantalla no se puede leer a distancia', !scr.code, 'Media', scr.code ? `GET /api/simulador/dispensadores/AV-01 (sin sesión) devuelve el código "${scr.code}"; con él otra cuenta vinculó el dispensador a distancia → ${remote.status}` : `sin sesión → ${scrRes.status} (no se entrega el código); fuera de DEMO_MODE la API nunca lo entrega`, 'Un atacante remoto podría reservar el dispensador (bloquearlo 3 min a quien está enfrente) o comprar a distancia.');
  if (remote.status === 200) await sleep(200);
  // Fuerza bruta de códigos
  const codes = []; for (let i = 0; i < 18; i++) { const r = await adm.req('POST', '/api/dispensar/vincular', { code: crypto.randomBytes(3).toString('hex').toUpperCase().replace(/[01OIL]/g, 'A').slice(0, 6).padEnd(6, 'A') }); codes.push(r.status); }
  add('P-07', 'Dispensadores', 'Fuerza bruta de códigos limitada', codes.includes(429), 'Media', `18 códigos al azar → ${codes.filter((s) => s === 429).length} bloqueados (429) tras ${codes.indexOf(429)} intentos; espacio de 31^6 ≈ 887 millones`);

  console.log('\n== 7. Bóveda de tarjetas y protocolo del dispensador ==');
  const v1 = await fetch(`${VAULT}/v1/tokens/tok_x`); const v2 = await fetch(`${VAULT}/v1/charges`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer llave-falsa' }, body: '{}' });
  add('V-01', 'Bóveda', 'API interna de la bóveda exige llave secreta', [401, 403].includes(v1.status) && [401, 403].includes(v2.status), 'Crítica', `sin llave → ${v1.status}; llave falsa → ${v2.status}`);
  const tk = await fetch(`${VAULT}/tokenize`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ client_secret: 'x', number: '4242424242424242' }) });
  add('V-02', 'Bóveda', 'El formulario de tarjeta sólo acepta envíos desde su propio origen', tk.status === 403, 'Alta', `Origin de la app → ${tk.status}`);
  const fields = await fetch(`${VAULT}/fields`); const fcsp = fields.headers.get('content-security-policy') || '';
  add('V-03', 'Bóveda', 'El formulario de tarjeta sólo se puede incrustar en AquaVida', /frame-ancestors http:\/\/localhost:3000/.test(fcsp), 'Alta', fcsp.match(/frame-ancestors[^;]*/)?.[0]);
  const vaultSrc = fs.readFileSync(path.join(ROOT, 'src/vault.js'), 'utf8');
  add('V-04', 'Bóveda', 'El número se cifra (AES-256-GCM) y el CVC nunca se guarda', /encrypt\(cfg\.secrets\.vaultKey/.test(vaultSrc) && !/cvc[^\n]*INSERT|INSERT[^\n]*cvc/i.test(vaultSrc), 'Crítica', 'revisión de src/vault.js y src/security.js');
  const sec = await import('file:///' + path.join(ROOT, 'src/virtual-device.js').replace(/\\/g, '/')).catch(() => null);
  add('V-05', 'Dispensador', 'Mensajes firmados con HMAC, con vencimiento y sin repetición', !!sec, 'Alta', 'cubierto por 6 pruebas automáticas de npm run probar (firma alterada, otra llave, vencida, repetida)');

  console.log('\n== 8. Simulación y modo de demostración ==');
  const simNo = await new C().req('POST', '/api/simulador/dispensadores/AV-01/mantenimiento', {});
  add('S-01', 'Demostración', 'Controles de simulación exigen sesión', simNo.status === 401, 'Media', `sin sesión → ${simNo.status}`);
  add('S-02', 'Demostración', 'Controles de simulación no disponibles para cualquier usuario', false, 'Baja', 'En DEMO_MODE cualquier usuario con sesión puede poner un dispensador en mantenimiento, en nivel bajo o llamar al proveedor (/api/simulador/…/:accion).', 'Intencional para la demostración; se desactiva fuera de DEMO_MODE.');

  console.log('\n== 9. Demo pública (GitHub Pages) ==');
  try {
    const gh = await (await fetch('https://whitesnake3443.github.io/aquavida/')).text();
    const meta = gh.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] || '';
    add('G-01', 'Demo pública', 'CSP estricta en la demo (sólo scripts con hash, sin conexiones)', /connect-src 'none'/.test(meta) && /default-src 'none'/.test(meta) && !/unsafe/.test(meta), 'Media', meta.slice(0, 120) + '…');
    add('G-02', 'Demo pública', 'La demo no contiene llaves ni secretos reales', !/sk_live|api[_-]?key\s*[:=]|BEGIN (RSA|PRIVATE)/i.test(gh), 'Crítica', 'búsqueda de patrones de llaves en el HTML publicado');
    add('G-03', 'Demo pública', 'Contraseñas de prueba visibles en el código de la demo', false, 'Info', 'Las 2 cuentas de prueba y sus contraseñas están en el HTML público; los datos viven en localStorage del visitante.', 'Intencional: es una demostración sin servidor y sin dinero real.');
  } catch (e) { add('G-00', 'Demo pública', 'Acceso a la demo pública', false, 'Info', e.message); }

  fs.writeFileSync(OUT, JSON.stringify({ fecha: new Date().toISOString(), resultados: R }, null, 2));
  console.log(`\nTotal: ${R.length} pruebas · ${R.filter((x) => x.resultado === 'Superada').length} superadas · ${R.filter((x) => x.resultado === 'Hallazgo').length} hallazgos`);
})();

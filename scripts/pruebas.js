'use strict';
/*
  Pruebas automáticas de funcionamiento y seguridad.
  Uso: con el servidor encendido (npm start), en otra terminal: npm run probar
  Crea un usuario nuevo en cada ejecución; no toca los saldos de las cuentas de prueba salvo recargas pequeñas.
  Nota: el límite de inicios de sesión es de 30 cada 15 min por conexión; espera entre ejecuciones seguidas.
*/
const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const { CUENTAS } = require('../src/cuentas-prueba');
const { sign, verify, VirtualDevice } = require('../src/virtual-device');

const BASE = 'http://localhost:3000';
const VAULT = 'http://localhost:4100';
let pass = 0; let fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log('  ✔ ' + name); } else { fail++; console.log('  ✘ ' + name + (extra ? '  → ' + extra : '')); } };
const acct = (email) => CUENTAS.find((c) => c.email === email);

class Client {
  constructor() { this.cookie = ''; this.csrf = ''; this.setCookies = []; }
  async req(method, p, body, { origin = BASE, csrf = true, headers = {}, base = BASE } = {}) {
    const h = { Accept: 'application/json', ...headers };
    if (origin) h.Origin = origin;
    if (this.cookie) h.Cookie = this.cookie;
    if (body !== undefined && !h['Content-Type']) h['Content-Type'] = 'application/json';
    if (csrf && this.csrf && method !== 'GET') h['X-CSRF-Token'] = this.csrf;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), redirect: 'manual' });
    this.setCookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    for (const c of this.setCookies) { const m = /^av_sid=([^;]*)/.exec(c); if (m) this.cookie = m[1] ? `av_sid=${m[1]}` : ''; }
    let data = null; try { data = await r.json(); } catch { /* sin json */ }
    return { status: r.status, data, headers: r.headers };
  }
  async login(email, password) {
    const r = await this.req('POST', '/api/auth/login', { email, password });
    const loginCookies = this.setCookies;
    if (r.status === 200 && !r.data.twofa) this.csrf = (await this.req('GET', '/api/me')).data.csrf;
    this.setCookies = loginCookies;
    return r;
  }
}
function rawHost(host) {
  return new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: 3000, path: '/login', headers: { Host: host } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', () => resolve(0));
  });
}
async function tokenize(clientSecret, number, origin = VAULT) {
  const r = await fetch(`${VAULT}/tokenize`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ client_secret: clientSecret, holder: 'Prueba Automatica', number, exp_month: 12, exp_year: new Date().getFullYear() + 2, cvc: '123' }) });
  return { status: r.status, data: await r.json().catch(() => null) };
}
const csFrom = (url) => new URL(url).searchParams.get('cs');

(async () => {
  console.log('\nAquaVida · pruebas de funcionamiento y seguridad\n');

  console.log('Cabeceras y transporte');
  const page = await fetch(`${BASE}/login`);
  const csp = page.headers.get('content-security-policy') || '';
  ok(/script-src 'self'/.test(csp) && !/unsafe-inline/.test(csp), 'CSP estricta sin código en línea');
  ok(/frame-ancestors 'none'/.test(csp), 'La app no se puede incrustar (anti-clickjacking)');
  ok(page.headers.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options: nosniff');
  ok(page.headers.get('referrer-policy') === 'no-referrer', 'Referrer-Policy: no-referrer');
  ok(!page.headers.get('x-powered-by'), 'No revela la tecnología del servidor');
  ok([302, 421].includes(await rawHost('evil.example')), 'Rechaza Host ajeno (DNS rebinding)');

  console.log('\nPrimero se inicia sesión');
  for (const p of ['/simulador', '/modelo-3d?modo=vivo', '/app']) {
    const r = await fetch(BASE + p, { redirect: 'manual' });
    ok(r.status === 302 && r.headers.get('location') === '/login?next=' + encodeURIComponent(p), `${p.split('?')[0]} sin sesión lleva al inicio de sesión`, `${r.status} ${r.headers.get('location')}`);
  }
  const demo = await (await fetch(`${BASE}/api/demo/cuentas`)).json();
  ok(demo.cuentas.length === 2 && demo.cuentas.some((c) => c.role === 'admin') && demo.cuentas.some((c) => c.role === 'usuario'), 'El inicio de sesión muestra sólo 2 cuentas: comprador y administrador');

  console.log('\nInicio de sesión');
  const est = acct('estudiante@aquavida.test');
  const a = new Client();
  const wrong = await a.req('POST', '/api/auth/login', { email: est.email, password: 'incorrecta-123456' });
  const ghost = await a.req('POST', '/api/auth/login', { email: 'no-existe@aquavida.test', password: 'incorrecta-123456' });
  ok(wrong.status === 401 && ghost.status === 401 && wrong.data.error === ghost.data.error, 'Mismo mensaje para correo inexistente y contraseña errónea');
  const inj = await a.req('POST', '/api/auth/login', { email: "' OR 1=1 --@x.com", password: "' OR '1'='1" });
  ok(inj.status === 401, 'Inyección SQL en el login no tiene efecto');
  const li = await a.login(est.email, est.password);
  ok(li.status === 200, 'Login con cuenta de prueba');
  const sc = a.setCookies.join(';');
  ok(/HttpOnly/i.test(sc) && /SameSite=Strict/i.test(sc), 'Cookie de sesión HttpOnly y SameSite=Strict');
  ok((await new Client().req('GET', '/api/me')).status === 401, 'Sin sesión no hay acceso a la API');

  console.log('\nCSRF y origen');
  ok((await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', {}, { csrf: false })).status === 403, 'POST sin token CSRF → 403');
  ok((await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', {}, { origin: 'https://evil.example' })).status === 403, 'POST desde otro origen → 403');
  ok((await a.req('POST', '/api/seguridad/sesiones/cerrar-otras', 'x=1', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status === 415, 'Formularios no JSON → 415');

  console.log('\nTarjetas (bóveda simulada)');
  const before = (await a.req('GET', '/api/me')).data.balance_cents;
  let si = await a.req('POST', '/api/tarjetas/iniciar', {});
  ok(si.status === 200 && si.data.url.startsWith(VAULT), 'Se abre el formulario de la bóveda en otro origen');
  let cs = csFrom(si.data.url);
  ok((await tokenize(cs, '5555555555554444', BASE)).status === 403, 'La bóveda rechaza tokenizar desde el origen de la app');
  ok((await tokenize(cs, '4111111111111111')).status === 422, 'Tarjeta fuera de la lista de prueba → rechazada');
  ok((await tokenize(cs, '4242424242424241')).status === 422, 'Número con dígito verificador inválido → rechazado');
  const t = await tokenize(cs, '5555555555554444');
  ok(t.status === 201 && /^tok_/.test(t.data.token) && t.data.last4 === '4444', 'Tarjeta de prueba tokenizada');
  ok((await tokenize(cs, '5555555555554444')).status === 403, 'El formulario de un solo uso no se puede reutilizar');
  const add = await a.req('POST', '/api/tarjetas', { token: t.data.token });
  ok(add.status === 201, 'La app guarda el token');
  const cardsRes = await a.req('GET', '/api/tarjetas');
  ok(!JSON.stringify(cardsRes.data).includes('5555555555554444'), 'La app nunca devuelve el número completo');
  const other = new Client(); await other.login(acct('docente@aquavida.test').email, acct('docente@aquavida.test').password);
  ok((await other.req('POST', '/api/tarjetas', { token: t.data.token })).status === 403, 'Otro usuario no puede usar ese token');
  ok((await fetch(`${VAULT}/v1/tokens/${t.data.token}`)).status === 401, 'API interna de la bóveda exige llave secreta');

  console.log('\nRecargas');
  const card = add.data.card;
  const idem = crypto.randomUUID();
  const r1 = await a.req('POST', '/api/recargas', { amount_cents: 10000, card_id: card.id, idem });
  ok(r1.status === 200 && r1.data.status === 'aprobada' && r1.data.balance_cents === before + 10000, 'Recarga aprobada suma RD$100');
  const r2 = await a.req('POST', '/api/recargas', { amount_cents: 10000, card_id: card.id, idem });
  const after2 = (await a.req('GET', '/api/me')).data.balance_cents;
  ok(r2.status === 200 && after2 === before + 10000, 'Reintentar la misma recarga no cobra dos veces (idempotencia)');
  ok((await a.req('POST', '/api/recargas', { amount_cents: 999999999, card_id: card.id, idem: crypto.randomUUID() })).status === 400, 'Monto fuera de rango → rechazado');
  ok((await a.req('POST', '/api/recargas', { amount_cents: 10000, card_id: cardsRes.data.cards[0].id + 9999, idem: crypto.randomUUID() })).status === 404, 'No se puede usar una tarjeta ajena o inexistente');
  ok((await other.req('DELETE', `/api/tarjetas/${card.id}`)).status === 404, 'Otro usuario no puede borrar la tarjeta');
  ok((await a.req('DELETE', `/api/tarjetas/${card.id}`)).status === 200, 'Eliminar la tarjeta borra también el token en la bóveda');
  const low = new Client(); const lowAcct = acct('saldo.bajo@aquavida.test'); await low.login(lowAcct.email, lowAcct.password);
  const lowCards = (await low.req('GET', '/api/tarjetas')).data.cards;
  const lowBal0 = (await low.req('GET', '/api/me')).data.balance_cents;
  const dec = await low.req('POST', '/api/recargas', { amount_cents: 10000, card_id: lowCards[0].id, idem: crypto.randomUUID() });
  ok(dec.data?.status === 'rechazada' && dec.data.balance_cents === lowBal0, 'Tarjeta rechazada por el banco no suma saldo');

  console.log('\nDispensar');
  ok((await new Client().req('GET', '/api/simulador/dispensadores/AV-01')).status === 401, 'La pantalla del dispensador (con su código) exige sesión');
  const scr1 = (await a.req('GET', '/api/simulador/dispensadores/AV-01')).data;
  const scr2 = (await a.req('GET', '/api/simulador/dispensadores/AV-02')).data;
  if (!scr1.code || !scr2.code) { ok(false, 'Los dispensadores están disponibles', `AV-01: ${scr1.state}, AV-02: ${scr2.state}`); }
  else {
    ok(!JSON.stringify(scr1).includes('@'), 'La pantalla pública no expone datos de usuarios');
    // Saldo insuficiente (cuenta saldo.bajo en AV-01)
    ok((await low.req('POST', '/api/dispensar/vincular', { code: scr1.code })).status === 200, 'Vincular con el código de la pantalla');
    ok((await a.req('POST', '/api/dispensar/vincular', { code: scr1.code })).status === 409, 'Un código reservado no lo puede usar otra persona');
    const poor = await low.req('POST', '/api/pedidos', { code: scr1.code, ml: 750, idem: crypto.randomUUID() });
    ok(poor.status === 402, 'Saldo insuficiente → no se dispensa');
    ok((await low.req('GET', '/api/me')).data.balance_cents === lowBal0, 'El intento sin saldo no descuenta nada');
    // Compra válida (cuenta estudiante en AV-02)
    const bal0 = (await a.req('GET', '/api/me')).data.balance_cents;
    ok((await a.req('POST', '/api/dispensar/vincular', { code: scr2.code })).status === 200, 'Vincular AV-02');
    const oidem = crypto.randomUUID();
    const o1 = await a.req('POST', '/api/pedidos', { code: scr2.code, ml: 250, idem: oidem });
    ok(o1.status === 201 && o1.data.order.status === 'dispensando', 'Compra de 250 mL autorizada y enviada al dispensador');
    const o2 = await a.req('POST', '/api/pedidos', { code: scr2.code, ml: 250, idem: oidem });
    const bal1 = (await a.req('GET', '/api/me')).data.balance_cents;
    ok(o2.data?.order?.id === o1.data?.order?.id && bal1 === bal0 - 500, 'Repetir la compra no cobra dos veces');
    if (o1.data?.order) ok((await low.req('GET', `/api/pedidos/${o1.data.order.id}`)).status === 404, 'Un usuario no puede ver pedidos ajenos');
    ok((await low.req('POST', '/api/dispensar/vincular', { code: scr2.code })).status === 404, 'El código ya usado no sirve otra vez');
  }

  console.log('\nProtocolo firmado del dispensador (HMAC)');
  const secret = crypto.randomBytes(32).toString('hex');
  const dev = new VirtualDevice('AV-99', secret, () => {}, { level_main: 0.8, level_sec: 0.9, temp: 26 });
  const good = sign(secret, { type: 'autorizacion', order: 'ped_x', dispenser: 'AV-99', ml: 250, nonce: 'n1', exp: Date.now() + 60e3 });
  const forged = { body: good.body.replace('250', '750'), sig: good.sig };
  ok(dev.receive(forged).reason === 'firma_invalida', 'Autorización alterada → rechazada');
  ok(dev.receive(sign(crypto.randomBytes(32).toString('hex'), JSON.parse(good.body))).reason === 'firma_invalida', 'Firma con otra llave → rechazada');
  ok(dev.receive(sign(secret, { type: 'autorizacion', order: 'ped_y', dispenser: 'AV-99', ml: 250, nonce: 'n2', exp: Date.now() - 1 })).reason === 'autorizacion_vencida', 'Autorización vencida → rechazada');
  ok(dev.receive(good).ok === true, 'Autorización válida → aceptada');
  ok(dev.receive(good).reason === 'autorizacion_repetida', 'Repetir la misma autorización → rechazada');
  ok(verify(secret, good) !== null, 'Verificación de firma correcta');

  console.log('\nNivel bajo y aviso al proveedor (simulación conectada)');
  ok((await new Client().req('POST', '/api/simulador/dispensadores/AV-01/nivel-bajo', {})).status === 401, 'Sin sesión no se puede cambiar el nivel');
  // se parte de un dispensador lleno, sin visitas abiertas ni mantenimiento
  await a.req('POST', '/api/simulador/dispensadores/AV-01/reabastecer', {});
  await a.req('POST', '/api/simulador/dispensadores/AV-01/fin-mantenimiento', {});
  const bajo = await a.req('POST', '/api/simulador/dispensadores/AV-01/nivel-bajo', {});
  ok(bajo.status === 200 && bajo.data.dispenser.level_main < 0.2 && bajo.data.dispenser.aviso?.estado === 'enviado', 'Nivel bajo simulado (modelo 3D) → aviso enviado al proveedor', JSON.stringify(bajo.data?.dispenser?.aviso));
  const adm = new Client(); await adm.login('admin@aquavida.test', acct('admin@aquavida.test').password);
  const res = (await adm.req('GET', '/api/admin/resumen')).data;
  const av2 = res?.dispensers?.find((d) => d.id === 'AV-01');
  ok(av2 && av2.level_main < 0.2 && av2.aviso?.estado === 'enviado' && /AV-01/.test(av2.aviso.mensaje), 'El panel de administración ve el mismo nivel y el aviso');
  ok(res.proveedor?.plan?.proxima > Date.now() && res.proveedor.plan.dias.length > 0, 'Hay un plan semanal de reabastecimiento con la próxima visita');
  const adel = await a.req('POST', '/api/simulador/dispensadores/AV-01/adelantar', {});
  ok(adel.data?.dispenser?.aviso?.estado === 'en_sitio' && adel.data.dispenser.state === 'mantenimiento', 'Adelantar la llegada: el proveedor llega y el dispensador entra en mantenimiento', `${adel.status} ${JSON.stringify(adel.data)?.slice(0, 200)}`);
  const scr = (await a.req('GET', '/api/simulador/dispensadores/AV-01')).data;
  ok(scr.state === 'mantenimiento' && !scr.code, 'En mantenimiento la pantalla no ofrece código para comprar');
  const lleno = await a.req('POST', '/api/simulador/dispensadores/AV-01/reabastecer', {});
  ok(lleno.data?.dispenser?.aviso?.estado === 'reabastecido', 'Reabastecer cierra la visita del proveedor');
  await a.req('POST', '/api/simulador/dispensadores/AV-01/fin-mantenimiento', {});
  const mant = await a.req('POST', '/api/simulador/dispensadores/AV-01/mantenimiento', {});
  ok(mant.data?.dispenser?.state === 'mantenimiento', 'Modo mantenimiento manual');
  const fin = await a.req('POST', '/api/simulador/dispensadores/AV-01/fin-mantenimiento', {});
  ok(fin.data?.dispenser?.state === 'disponible', 'Terminar el mantenimiento: vuelve a vender');

  console.log('\nCuentas nuevas y bloqueo');
  const n = new Client();
  const email = `prueba.${Date.now()}@aquavida.test`;
  ok((await n.req('POST', '/api/auth/registro', { name: '<script>alert(1)</script>', email, password: 'Cascada-Lunar-904' })).status === 400, 'Nombre con HTML → rechazado');
  ok((await n.req('POST', '/api/auth/registro', { name: 'Prueba Uno', email, password: 'password123' })).status === 400, 'Contraseña común → rechazada');
  ok((await n.req('POST', '/api/auth/registro', { name: 'Prueba Uno', email, password: 'Cascada-Lunar-904' })).status === 201, 'Registro de cuenta nueva');
  ok((await n.req('GET', '/api/admin/resumen')).status === 404, 'Usuario normal no ve el panel de administración');
  n.csrf = (await n.req('GET', '/api/me')).data.csrf;
  const old = n.cookie;
  await n.req('POST', '/api/auth/logout', {});
  for (let i = 0; i < 5; i++) await n.req('POST', '/api/auth/login', { email, password: 'equivocada-0000' });
  const locked = await n.req('POST', '/api/auth/login', { email, password: 'Cascada-Lunar-904' });
  ok(locked.status === 429, 'Tras 5 intentos fallidos la cuenta se bloquea 15 min');
  const stale = new Client(); stale.cookie = old;
  ok((await stale.req('GET', '/api/me')).status === 401, 'Una sesión cerrada ya no sirve');

  console.log(`\nResultado: ${pass} correctas, ${fail} fallidas\n`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('Error al ejecutar las pruebas:', e.message, '\n¿Está encendido el servidor (npm start)?'); process.exit(1); });

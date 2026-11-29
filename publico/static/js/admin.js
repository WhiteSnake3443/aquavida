import { api, setCsrf, el, clear, money, money0, n0, n1, dateTime, toast, alertBox, icon, countTo, countFromZero } from './lib.js';

/*
  Panel de administración «en vivo».
  - La estructura se dibuja una vez y luego sólo se actualizan los valores (cada 1.5 s), así las animaciones no se repiten.
  - Muestra el mismo estado que el modelo 3D y el simulador: si alguien simula «Nivel bajo» allá, aparece aquí.
  - La tarjeta «Aviso al proveedor» explica paso a paso cómo se le avisa al proveedor cuando hay poca agua.
*/
const main = document.getElementById('main');
const STATE = { disponible: ['ok', 'Disponible'], dispensando: ['neutral', 'Dispensando'], fuera_de_servicio: ['err', 'Fuera de servicio'] };
const hora = (ms) => (ms ? new Date(ms).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
let built = false, umbral = 0.2, skew = 0, lastOk = 0;
const UI = {};

async function action(url, okMsg) {
  try { await api(url, { method: 'POST', body: {} }); toast(okMsg); load(); }
  catch (x) { toast(x.message, 'error'); }
}

/* ---------- Estructura (una sola vez) ---------- */
function kpi(key, label, ic, eco) {
  const b = el('b', { text: '–' }); UI[key] = b;
  return el('div', { class: 'kpi2' }, el('span', { class: `ic ${eco ? 'eco' : ''}` }, icon(ic)), el('div', {}, el('span', { text: label }), b));
}
function tanque(label, litros) {
  const agua = el('div', { class: 'agua' }); const marca = el('div', { class: 'umbral', title: `Umbral de aviso: ${Math.round(umbral * 100)} %` });
  marca.style.bottom = `${umbral * 100}%`;
  const vaso = el('div', { class: 'vaso', role: 'img' }, agua, marca);
  const pct = el('b', { text: '–' }); const sub = el('span', { text: `${label} · ${litros} L` });
  return { node: el('div', { class: 'tanque' }, vaso, el('div', { class: 'dato' }, pct, sub)), vaso, agua, pct, label };
}
function setTanque(t, v, conUmbral) {
  const f = Math.max(0, Math.min(1, v));
  t.agua.style.height = `${f * 100}%`;
  t.vaso.classList.toggle('bajo', conUmbral && f < umbral && f >= 0.05);
  t.vaso.classList.toggle('vacio', conUmbral && f < 0.05);
  t.vaso.setAttribute('aria-label', `${t.label}: ${Math.round(f * 100)} %`);
  countTo(t.pct, f * 100, (x) => `${Math.round(x)} %`);
}
function dispCard(d, i) {
  const pill = el('span', { class: 'pill' });
  const t1 = tanque('Depósito principal', 25); const t2 = tanque('Depósito frío', 8);
  const temp = el('span'); const comp = el('span');
  const chipComp = el('span', { class: 'chip2' }, icon('nieve', 16), comp);
  const aviso = el('div', { hidden: true });
  const usos = el('span', { class: 'small muted' });
  const card = el('section', { class: 'card stack disp entra', 'data-id': d.id },
    el('div', { class: 'cab' }, el('div', {}, el('h3', { text: `${d.id} · ${d.location}` }), usos), pill),
    aviso,
    el('div', { class: 'tanques' }, t1.node, t2.node),
    el('div', { class: 'chips' }, el('span', { class: 'chip2' }, icon('termometro', 16), temp), chipComp,
      el('span', { class: 'chip2' }, icon('campana', 16), `Aviso bajo ${Math.round(umbral * 100)} %`)),
    el('div', { class: 'row' },
      el('button', { class: 'btn', type: 'button', text: 'Reabastecer', onclick: () => action(`/api/admin/dispensadores/${d.id}/reabastecer`, 'Depósito reabastecido') }),
      el('button', { class: 'btn', type: 'button', text: 'Simular nivel bajo', onclick: () => action(`/api/admin/dispensadores/${d.id}/nivel-bajo`, 'Nivel bajo simulado: se avisó al proveedor') })));
  card.style.setProperty('--i', String(i + 1));
  return { card, pill, t1, t2, temp, comp, chipComp, aviso, usos };
}
function nodo(ic, titulo, sub, n) {
  const viaja = el('span', { class: 'viaja' }); viaja.style.setProperty('--n', String(n));
  return el('div', { class: 'nodo' }, viaja, el('div', { class: 'bola' }, icon(ic, 24)), el('b', { text: titulo }), el('span', { text: sub }));
}

function build(r) {
  clear(main);
  umbral = r.proveedor.umbral;
  // Resumen
  main.append(el('section', { class: 'card stack entra' },
    el('div', { class: 'seccion' }, el('h2', { text: 'Resumen' }), el('span', { class: 'small muted', text: 'Ventas completadas en todos los dispensadores' })),
    el('div', { class: 'kpis' },
      kpi('usos', 'Usos totales', 'vaso'), kpi('litros', 'Litros servidos', 'gota'), kpi('botellas', 'Botellas evitadas', 'hoja', true),
      kpi('ventas', 'Ventas (saldo)', 'dinero'), kpi('hoyUsos', 'Usos últimas 24 h', 'vaso'), kpi('hoyLitros', 'Litros últimas 24 h', 'gota'))));

  // Aviso al proveedor
  const flujo = el('div', { class: 'flujo', 'aria-hidden': 'true' },
    nodo('sensor', 'Sensor de nivel', 'Mide el depósito principal', 0),
    nodo('chip', 'ESP32', 'Reporta por Wi-Fi (firmado)', 1),
    nodo('servidor', 'Servidor AquaVida', 'Crea el aviso', 2),
    nodo('camion', 'Proveedor', 'WhatsApp y correo', 3));
  UI.flujo = flujo; UI.nodos = [...flujo.children];
  UI.avTitulo = el('h2', { text: 'Aviso al proveedor' });
  UI.avEstado = el('span', { class: 'pill neutral', text: 'Sin avisos' });
  UI.avResumen = el('p', { class: 'muted' });
  UI.pasos = el('ol', { class: 'pasos-aviso' });
  UI.cuenta = el('div', { hidden: true });
  UI.chat = el('div', { class: 'chat', 'aria-live': 'polite' });
  UI.historial = el('ul', { class: 'list' });
  UI.avCard = el('section', { class: 'card stack aviso-card entra' },
    el('div', { class: 'seccion' }, UI.avTitulo, UI.avEstado), UI.avResumen, flujo,
    el('div', { class: 'aviso-cols' }, el('div', { class: 'stack' }, UI.pasos, UI.cuenta), UI.chat),
    el('details', {}, el('summary', { class: 'small', text: 'Avisos anteriores' }), UI.historial));
  UI.avCard.style.setProperty('--i', '1');
  main.append(UI.avCard);

  // Dispensadores
  UI.disps = new Map(); const grid = el('div', { class: 'disp-grid' });
  r.dispensers.forEach((d, i) => { const c = dispCard(d, i); UI.disps.set(d.id, c); grid.append(c.card); });
  main.append(el('section', { class: 'stack' },
    el('div', { class: 'seccion' }, el('h2', { text: 'Dispensadores' }), el('span', { class: 'small muted', text: 'Niveles, temperatura y compresor en vivo. La línea punteada es el umbral de aviso.' })), grid));

  // Tablas
  UI.ped = el('tbody'); UI.us = el('tbody'); UI.ev = el('tbody');
  const tabla = (heads, nums, body) => el('div', { class: 'tw' }, el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h, i) => el('th', { class: nums.includes(i) ? 'n' : null, text: h })))), body));
  main.append(
    el('section', { class: 'card stack entra' }, el('h2', { text: 'Pedidos recientes' }),
      el('p', { class: 'small muted', text: 'Error = diferencia entre el volumen pedido y el medido (requisito R-01: máximo 5 %).' }),
      tabla(['Fecha', 'Usuario', 'Disp.', 'Pedido', 'Real', 'Error', 'Precio', 'Estado'], [3, 4, 5, 6], UI.ped)),
    el('section', { class: 'card stack entra' }, el('h2', { text: 'Usuarios' }), tabla(['Nombre', 'Correo', 'Rol', 'Saldo', '2FA', 'Estado'], [3], UI.us)),
    el('section', { class: 'card stack entra' }, el('h2', { text: 'Registro de seguridad y alertas' }), tabla(['Fecha', 'Evento', 'Usuario', 'Detalle'], [], UI.ev)));
  built = true;
}

/* ---------- Actualización en vivo ---------- */
const fmtL = (x) => `${n1(x)} L`;
function updateKpis(r) {
  const f = built && UI.usos.dataset.v != null ? countTo : countFromZero;
  f(UI.usos, r.totals.usos, (x) => n0(Math.round(x))); f(UI.litros, r.totals.litros, fmtL); f(UI.botellas, r.totals.botellas, (x) => n1(x));
  f(UI.ventas, r.totals.ventas_cents, (x) => money0(Math.round(x))); f(UI.hoyUsos, r.hoy.usos, (x) => n0(Math.round(x))); f(UI.hoyLitros, r.hoy.litros, fmtL);
}
function updateDisps(r) {
  for (const d of r.dispensers) {
    const c = UI.disps.get(d.id); if (!c) continue;
    const [cls, txt] = STATE[d.state] || ['neutral', d.state];
    c.pill.className = `pill ${cls}`; c.pill.textContent = txt;
    c.usos.textContent = `${n0(d.uses)} usos · ${n1(d.ml_total / 1000)} L servidos`;
    setTanque(c.t1, d.level_main, true); setTanque(c.t2, d.level_sec, false);
    c.temp.textContent = `Agua ${n1(d.temp)} °C · objetivo 8 °C`;
    c.comp.textContent = d.compresor ? 'Compresor enfriando' : 'Compresor en reposo';
    c.chipComp.classList.toggle('frio', !!d.compresor);
    const a = d.aviso;
    const msg = !a ? (d.low_alert ? 'Nivel bajo: preparando el aviso al proveedor…' : null)
      : a.estado === 'enviado' ? 'Nivel bajo: aviso enviado al proveedor. Esperando respuesta…'
        : a.estado === 'confirmado' ? `El proveedor va en camino (llega en ${a.llega_en_s ?? '–'} s).` : 'Reabastecido por el proveedor.';
    c.aviso.hidden = !msg;
    if (msg) { clear(c.aviso).append(alertBox(a && a.estado === 'reabastecido' ? 'ok' : a && a.estado === 'confirmado' ? 'info' : 'warn', msg)); }
  }
}

function updateAviso(r) {
  // Se muestra el aviso abierto (o el último recién cerrado) de cualquier dispensador
  const conAviso = r.dispensers.filter((d) => d.aviso);
  const d = conAviso.find((x) => x.aviso.estado !== 'reabastecido') || conAviso[0];
  const a = d ? d.aviso : null; const P = r.proveedor;
  const est = a ? a.estado : '';
  UI.avCard.className = `card stack aviso-card ${est}`;
  const [pc, pt] = { enviado: ['warn', 'Aviso enviado'], confirmado: ['ok', 'Proveedor en camino'], reabastecido: ['ok', 'Reabastecido'] }[est] || ['neutral', 'Todo en orden'];
  UI.avEstado.className = `pill ${pc}`; UI.avEstado.textContent = pt;
  UI.avResumen.textContent = !a
    ? `Ningún dispensador está bajo el ${Math.round(umbral * 100)} %. Cuando el sensor de nivel marque menos, el ESP32 lo reporta y el servidor le escribe automáticamente a ${P.nombre} por ${P.canal}. Pruébalo con «Simular nivel bajo» aquí, en el modelo 3D o en el simulador.`
    : `${d.id} · ${d.location}: el depósito principal bajó al ${Math.round(a.nivel * 100)} %. Así se le avisó al proveedor:`;

  // Diagrama: sensor → ESP32 → servidor → proveedor
  const [s, e, sv, p] = UI.nodos;
  for (const n of UI.nodos) n.className = 'nodo';
  if (est === 'enviado') { s.classList.add('alerta'); e.classList.add('on'); sv.classList.add('on'); p.classList.add('alerta'); }
  else if (est === 'confirmado') { s.classList.add('alerta'); e.classList.add('on'); sv.classList.add('on'); p.classList.add('listo'); }
  else if (est === 'reabastecido') UI.nodos.forEach((n) => n.classList.add('listo'));
  UI.flujo.classList.toggle('enviando', est === 'enviado');
  UI.flujo.classList.toggle('respuesta', est === 'confirmado');

  // Pasos con hora
  const pasos = [
    ['Nivel bajo detectado por el sensor', a?.creado, !!a],
    ['El ESP32 lo reportó al servidor', a?.creado, !!a],
    [`El servidor escribió al proveedor (${P.canal})`, a?.creado, !!a],
    ['El proveedor confirmó y va en camino', a?.confirmado, est === 'confirmado' || est === 'reabastecido'],
    ['El proveedor rellenó el depósito', a?.reabastecido, est === 'reabastecido'],
  ];
  const actual = est === 'enviado' ? 3 : est === 'confirmado' ? 4 : -1;
  clear(UI.pasos);
  pasos.forEach(([t, ms, hecho], i) => UI.pasos.append(el('li', { class: hecho ? 'hecho' : i === actual ? 'actual' : '' }, el('i'), el('span', { text: t }), el('time', { text: hecho ? hora(ms) : '' }))));

  // Cuenta regresiva de llegada (se mueve cada segundo entre consultas)
  UI.llega = est === 'confirmado' && a.llega ? a.llega : 0;
  UI.cuenta.hidden = !UI.llega;
  if (UI.llega && !UI.cuenta.firstChild) UI.cuenta.append(el('p', { class: 'small muted', text: 'Llega en (simulado; en la vida real ~30 min)' }), el('div', { class: 'cuenta', id: 'cuenta' }));
  tickCuenta();

  // Chat: lo que recibe el proveedor y lo que responde
  const key = a ? `${a.id}-${est}` : 'nada';
  if (UI.chatKey !== key) {
    UI.chatKey = key; clear(UI.chat);
    UI.chat.append(el('div', { class: 'chat-cab' }, el('span', { class: 'av' }, icon('mensaje', 18)),
      el('div', {}, el('b', { text: P.nombre }), `${P.telefono} · ${P.correo}`)));
    if (!a) UI.chat.append(el('p', { class: 'small muted', text: 'Aquí aparecerá el mensaje que recibe el proveedor por WhatsApp y correo cuando un dispensador tenga poca agua.' }));
    else {
      UI.chat.append(el('div', { class: 'burbuja sale' }, a.mensaje, el('small', { text: `AquaVida · ${hora(a.creado)}` })));
      if (est === 'enviado') UI.chat.append(el('div', { class: 'escribiendo', 'aria-label': 'El proveedor está escribiendo' }, el('i'), el('i'), el('i')));
      if (a.respuesta) UI.chat.append(el('div', { class: 'burbuja entra-msg' }, a.respuesta, el('small', { text: `${P.nombre} · ${hora(a.confirmado)}` })));
      if (est === 'reabastecido') UI.chat.append(el('div', { class: 'burbuja sale' }, `Gracias. El sensor ya marca el depósito lleno; aviso cerrado.`, el('small', { text: `AquaVida · ${hora(a.reabastecido)}` })));
    }
  }

  // Historial
  clear(UI.historial);
  if (!r.avisos.length) UI.historial.append(el('li', { class: 'muted', text: 'Sin avisos todavía.' }));
  for (const h of r.avisos) {
    UI.historial.append(el('li', {}, el('div', {}, el('b', { text: `${h.dispenser_id} · ${Math.round(h.nivel * 100)} %` }), el('div', { class: 'small muted', text: dateTime(h.creado) })),
      el('span', { class: `pill ${h.estado === 'enviado' ? 'warn' : 'ok'}`, text: h.estado })));
  }
}
function tickCuenta() {
  const c = document.getElementById('cuenta');
  if (!c || !UI.llega) return;
  c.textContent = `${Math.max(0, Math.round((UI.llega - (Date.now() + skew)) / 1000))} s`;
}

let lastTables = '';
function updateTables(r) {
  const sig = JSON.stringify([r.pedidos, r.usuarios, r.eventos]);
  if (sig === lastTables) return; lastTables = sig;
  clear(UI.ped);
  for (const o of r.pedidos) {
    UI.ped.append(el('tr', {}, el('td', { text: dateTime(o.created_at) }), el('td', { text: o.email }), el('td', { text: o.dispenser_id }),
      el('td', { class: 'n', text: `${o.ml} mL` }), el('td', { class: 'n', text: o.real_ml ? `${o.real_ml} mL` : '–' }),
      el('td', { class: 'n', text: o.error_pct == null ? '–' : `${o.error_pct > 0 ? '+' : ''}${n1(o.error_pct)} %` }),
      el('td', { class: 'n', text: money(o.price_cents) }), el('td', {}, el('span', { class: `pill ${o.status === 'completado' ? 'ok' : o.status === 'reembolsado' ? 'warn' : 'neutral'}`, text: o.status }))));
  }
  clear(UI.us);
  for (const u of r.usuarios) {
    UI.us.append(el('tr', {}, el('td', { text: u.name }), el('td', { text: u.email }), el('td', { text: u.role }),
      el('td', { class: 'n', text: money(u.balance_cents) }), el('td', { text: u.totp_enabled ? 'Sí' : 'No' }),
      el('td', {}, u.bloqueado
        ? el('button', { class: 'btn', type: 'button', text: 'Desbloquear', onclick: () => action(`/api/admin/usuarios/${u.id}/desbloquear`, 'Cuenta desbloqueada') })
        : el('span', { class: 'pill ok', text: 'Activa' }))));
  }
  clear(UI.ev);
  for (const e of r.eventos) UI.ev.append(el('tr', {}, el('td', { text: dateTime(e.created_at) }), el('td', { text: e.event }), el('td', { text: e.email || 'sistema' }), el('td', { text: e.detail || '' })));
}

async function load() {
  let r;
  try { r = await api('/api/admin/resumen'); }
  catch (x) { if (!built) clear(main).append(alertBox('error', x.message)); return; }
  skew = r.ahora - Date.now(); lastOk = Date.now();
  if (!built) build(r);
  updateKpis(r); updateDisps(r); updateAviso(r); updateTables(r);
}
function envivo() {
  const s = Math.round((Date.now() - lastOk) / 1000); const b = document.getElementById('updated');
  b.classList.toggle('viejo', s > 6);
  b.lastChild.textContent = lastOk ? (s <= 2 ? 'En vivo · actualizado ahora' : `En vivo · actualizado hace ${s} s`) : 'Conectando…';
}

(async () => {
  try { const me = await api('/api/me'); setCsrf(me.csrf); } catch { return; }
  document.getElementById('logout').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST', body: {} }); } finally { location.replace('/login'); }
  });
  await load();
  setInterval(() => { if (!document.hidden) load(); }, 1500);
  setInterval(() => { tickCuenta(); envivo(); }, 1000);
})();

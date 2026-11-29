import { api, setCsrf, el, clear, money, money0, n0, n1, dateTime, toast, alertBox, icon, countTo, countFromZero } from './lib.js';

/*
  Panel de administración «en vivo».
  - La estructura se dibuja una vez y luego sólo se actualizan los valores (cada 1.5 s), así las animaciones no se repiten.
  - Muestra el mismo estado que el modelo 3D y el simulador: si alguien simula «Nivel bajo» allá, aparece aquí.
  - La tarjeta «Aviso al proveedor» explica paso a paso cómo se le avisa al proveedor cuando hay poca agua.
*/
const main = document.getElementById('main');
const STATE = { disponible: ['ok', 'Disponible'], dispensando: ['neutral', 'Dispensando'], fuera_de_servicio: ['err', 'Fuera de servicio'], mantenimiento: ['warn', 'Mantenimiento'] };
const hora = (ms) => (ms ? new Date(ms).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const horaCorta = (ms) => new Date(ms).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
const DIAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function faltaTexto(ms) {
  const m = Math.max(0, Math.round(ms / 60000)); const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
  return d ? `en ${d} d ${h} h` : h ? `en ${h} h ${mi} min` : `en ${mi} min`;
}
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
  const url = (a) => `/api/admin/dispensadores/${d.id}/${a}`;
  // Botones que cambian según el estado (se actualizan en updateDisps)
  const bMant = el('button', { class: 'btn', type: 'button', onclick: () => (c.enMant
    ? action(url('fin-mantenimiento'), 'Mantenimiento terminado: el dispensador vuelve a vender')
    : action(url('mantenimiento'), 'Modo mantenimiento: el dispensador no vende mientras tanto')) });
  const bAdel = el('button', { class: 'btn', type: 'button', onclick: () => action(url('adelantar'), 'El proveedor llegó al dispensador') });
  const card = el('section', { class: 'card stack disp entra', 'data-id': d.id },
    el('div', { class: 'cab' }, el('div', {}, el('h3', { text: `${d.id} · ${d.location}` }), usos), pill),
    aviso,
    el('div', { class: 'tanques' }, t1.node, t2.node),
    el('div', { class: 'chips' }, el('span', { class: 'chip2' }, icon('termometro', 16), temp), chipComp,
      el('span', { class: 'chip2' }, icon('campana', 16), `Aviso bajo ${Math.round(umbral * 100)} %`)),
    el('div', { class: 'row' },
      el('button', { class: 'btn', type: 'button', text: 'Simular nivel bajo', onclick: () => action(url('nivel-bajo'), 'Nivel bajo simulado: se avisó al proveedor') }),
      bAdel, bMant,
      el('button', { class: 'btn', type: 'button', text: 'Llenar al instante', title: 'Rellena el depósito sin esperar al proveedor', onclick: () => action(url('reabastecer'), 'Depósito reabastecido') })));
  card.style.setProperty('--i', String(i + 1));
  const c = { card, pill, t1, t2, temp, comp, chipComp, aviso, usos, bMant, bAdel, enMant: false };
  return c;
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
  UI.avTitulo = el('h2', { text: 'Proveedor de agua' });
  UI.avEstado = el('span', { class: 'pill neutral', text: 'Sin avisos' });
  UI.avResumen = el('p', { class: 'muted' });
  UI.pasos = el('ol', { class: 'pasos-aviso' });
  // Llegada: hora estimada + cuenta regresiva + botón para no esperar
  UI.cuentaTxt = el('div', { class: 'cuenta' }); UI.cuentaSub = el('p', { class: 'small muted' });
  UI.adelantar = el('button', { class: 'btn primary', type: 'button', text: 'Adelantar llegada (no esperar)' });
  UI.cuenta = el('div', { class: 'stack', hidden: true }, UI.cuentaSub, UI.cuentaTxt, el('div', { class: 'row' }, UI.adelantar));
  // Llenado con la manguera
  UI.fillBar = el('i'); UI.fillTxt = el('p', { class: 'small' });
  UI.llenado = el('div', { class: 'stack', hidden: true }, UI.fillTxt, el('div', { class: 'llenado' }, UI.fillBar));
  UI.chat = el('div', { class: 'chat', 'aria-live': 'polite' });
  UI.historial = el('ul', { class: 'list' });
  // Plan semanal de reabastecimiento
  const P = r.proveedor.plan;
  UI.planProx = el('b'); UI.planFalta = el('span');
  const plan = el('div', { class: 'plan' }, el('span', { class: 'ic' }, icon('camion', 22)),
    el('div', { class: 'prox' }, el('span', { text: `Reabastecimiento programado · ${P.texto}` }), UI.planProx, UI.planFalta),
    el('div', { class: 'dias', 'aria-label': `Días: ${P.texto}` }, ...DIAS.map((t, i) => el('span', { class: `dia ${P.dias.includes(i) ? 'si' : ''}`, text: t }))));
  UI.avCard = el('section', { class: 'card stack aviso-card entra' },
    el('div', { class: 'seccion' }, UI.avTitulo, UI.avEstado), plan, UI.avResumen, flujo,
    el('div', { class: 'aviso-cols' }, el('div', { class: 'stack' }, UI.pasos, UI.cuenta, UI.llenado), UI.chat),
    el('details', {}, el('summary', { class: 'small', text: 'Visitas anteriores' }), UI.historial));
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
    c.enMant = d.state === 'mantenimiento';
    c.bMant.textContent = c.enMant ? 'Terminar mantenimiento' : 'Modo mantenimiento';
    c.bMant.classList.toggle('primary', c.enMant);
    const enCamino = a && (a.estado === 'enviado' || a.estado === 'confirmado');
    c.bAdel.textContent = enCamino ? 'Adelantar llegada del proveedor' : 'Adelantar visita del proveedor';
    c.bAdel.disabled = !!(a && a.estado === 'en_sitio');
    const msg = d.mantenimiento && !(a && a.estado === 'en_sitio') ? `En mantenimiento: ${d.mantenimiento}. No vende hasta terminar.`
      : !a ? (d.low_alert ? 'Nivel bajo: preparando el aviso al proveedor…' : null)
        : a.estado === 'enviado' ? 'Nivel bajo: aviso enviado al proveedor. Esperando respuesta…'
          : a.estado === 'confirmado' ? `El proveedor va en camino: llega a las ${horaCorta(a.llega)} (faltan ${mmss(a.llega_en_s ?? 0)}).`
            : a.estado === 'en_sitio' ? (d.llenando ? `Mantenimiento: el proveedor está llenando el depósito (${Math.round(d.level_main * 100)} %).` : 'Mantenimiento: llegó el proveedor y está conectando la manguera.')
              : 'Reabastecido por el proveedor. Vuelve a vender.';
    c.aviso.hidden = !msg;
    const kind = d.mantenimiento || (a && a.estado === 'enviado') ? 'warn' : a && a.estado === 'reabastecido' ? 'ok' : 'info';
    if (msg && c.lastMsg !== msg) { c.lastMsg = msg; clear(c.aviso).append(alertBox(kind, msg)); }
    if (!msg) c.lastMsg = '';
  }
}

const TIPO = { aviso: 'Aviso por nivel bajo', programada: 'Visita programada', adelantada: 'Visita adelantada' };
const ESTADO_TXT = { enviado: 'Aviso enviado', confirmado: 'En camino', en_sitio: 'Rellenando', reabastecido: 'Reabastecido' };
function updateAviso(r) {
  // Se muestra la visita abierta (o la última recién cerrada) de cualquier dispensador
  const conAviso = r.dispensers.filter((d) => d.aviso);
  const d = conAviso.find((x) => x.aviso.estado !== 'reabastecido') || conAviso[0];
  const a = d ? d.aviso : null; const P = r.proveedor;
  const est = a ? a.estado : '';
  UI.avCard.className = `card stack aviso-card ${est === 'en_sitio' ? 'confirmado' : est}`;
  const [pc, pt] = { enviado: ['warn', 'Aviso enviado'], confirmado: ['ok', 'Proveedor en camino'], en_sitio: ['warn', 'Rellenando · mantenimiento'], reabastecido: ['ok', 'Reabastecido'] }[est] || ['neutral', 'Todo en orden'];
  UI.avEstado.className = `pill ${pc}`; UI.avEstado.textContent = pt;

  // Plan semanal
  UI.planProx.textContent = P.plan.proxima ? `Próxima visita: ${new Date(P.plan.proxima).toLocaleString('es-DO', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Sin plan';
  UI.planFalta.textContent = P.plan.proxima ? `${faltaTexto(P.plan.proxima - (Date.now() + skew))} · además, aviso automático si baja del ${Math.round(umbral * 100)} %` : '';

  UI.avResumen.textContent = !a
    ? `Ningún dispensador está bajo el ${Math.round(umbral * 100)} %. Si el sensor de nivel marca menos antes de la próxima visita, el ESP32 lo reporta y el servidor le escribe a ${P.nombre} por ${P.canal}. Pruébalo con «Simular nivel bajo» aquí, en el modelo 3D o en el simulador.`
    : a.tipo === 'aviso' ? `${d.id} · ${d.location}: el depósito principal bajó al ${Math.round(a.nivel * 100)} %. Así se le avisó al proveedor:`
      : `${d.id} · ${d.location}: ${TIPO[a.tipo].toLowerCase()} del proveedor (el depósito estaba al ${Math.round(a.nivel * 100)} %).`;

  // Diagrama: sensor → ESP32 → servidor → proveedor
  const [s, e, sv, p] = UI.nodos;
  for (const n of UI.nodos) n.className = 'nodo';
  if (est === 'enviado') { s.classList.add('alerta'); e.classList.add('on'); sv.classList.add('on'); p.classList.add('alerta'); }
  else if (est === 'confirmado') { s.classList.add('alerta'); e.classList.add('on'); sv.classList.add('on'); p.classList.add('listo'); }
  else if (est === 'en_sitio') { s.classList.add('on'); e.classList.add('on'); sv.classList.add('on'); p.classList.add('listo'); }
  else if (est === 'reabastecido') UI.nodos.forEach((n) => n.classList.add('listo'));
  UI.flujo.classList.toggle('enviando', est === 'enviado');
  UI.flujo.classList.toggle('respuesta', est === 'confirmado');

  // Pasos con hora
  const llego = est === 'en_sitio' || est === 'reabastecido';
  const pasos = (a && a.tipo !== 'aviso')
    ? [[`${TIPO[a.tipo]} (${a.tipo === 'programada' ? P.plan.texto : 'demostración'})`, a.creado, true]]
    : [['Nivel bajo detectado por el sensor', a?.creado, !!a], ['El ESP32 lo reportó al servidor', a?.creado, !!a],
      [`El servidor escribió al proveedor (${P.canal})`, a?.creado, !!a],
      [`El proveedor confirmó: llega en ~${P.llegada_texto}`, a?.confirmado, est === 'confirmado' || llego]];
  pasos.push(['Llegó con el camión: dispensador en mantenimiento', a?.llego, llego],
    ['Conectó la manguera y llenó el depósito', a?.llenando_desde, llego && !a.conectando],
    ['Depósito lleno: vuelve a vender', a?.reabastecido, est === 'reabastecido']);
  const actual = pasos.findIndex((x) => !x[2]);
  clear(UI.pasos);
  pasos.forEach(([t, ms, hecho], i) => UI.pasos.append(el('li', { class: hecho ? 'hecho' : a && i === actual ? 'actual' : '' }, el('i'), el('span', { text: t }), el('time', { text: hecho && ms ? hora(ms) : '' }))));

  // Llegada: hora estimada real y cuenta regresiva; se puede adelantar para no esperar
  UI.llega = est === 'confirmado' && a.llega ? a.llega : 0;
  UI.cuenta.hidden = !(est === 'confirmado' || est === 'enviado');
  if (!UI.cuenta.hidden) {
    UI.cuentaSub.textContent = est === 'enviado' ? 'Esperando la respuesta del proveedor…' : `Llega a las ${horaCorta(a.llega)} (tiempo real ~${P.llegada_texto}). Faltan:`;
    UI.adelantar.onclick = () => action(`/api/admin/dispensadores/${d.id}/adelantar`, 'El proveedor llegó al dispensador');
  }
  tickCuenta();
  // Llenado con la manguera (el nivel viene del sensor del dispensador)
  UI.llenado.hidden = est !== 'en_sitio';
  if (est === 'en_sitio') {
    UI.fillBar.style.width = `${Math.round(d.level_main * 100)}%`;
    UI.fillTxt.textContent = d.llenando ? `Llenando con la manguera a ${P.caudal_l_min} L/min: ${Math.round(d.level_main * 100)} % · el dispensador no vende mientras tanto`
      : 'El repartidor estacionó y está conectando la manguera al depósito principal…';
  }

  // Chat: lo que recibe el proveedor y lo que responde
  const key = a ? `${a.id}-${est}-${a.conectando}` : 'nada';
  if (UI.chatKey !== key) {
    UI.chatKey = key; clear(UI.chat);
    UI.chat.append(el('div', { class: 'chat-cab' }, el('span', { class: 'av' }, icon('mensaje', 18)),
      el('div', {}, el('b', { text: P.nombre }), `${P.telefono} · ${P.correo}`)));
    if (!a) UI.chat.append(el('p', { class: 'small muted', text: 'Aquí aparecerá el mensaje que recibe el proveedor por WhatsApp y correo cuando un dispensador tenga poca agua o le toque la visita programada.' }));
    else {
      UI.chat.append(el('div', { class: 'burbuja sale' }, a.mensaje, el('small', { text: `AquaVida · ${hora(a.creado)}` })));
      if (est === 'enviado') UI.chat.append(el('div', { class: 'escribiendo', 'aria-label': 'El proveedor está escribiendo' }, el('i'), el('i'), el('i')));
      if (a.respuesta) UI.chat.append(el('div', { class: 'burbuja entra-msg' }, a.respuesta, el('small', { text: `${P.nombre} · ${hora(a.confirmado)}` })));
      if (llego) UI.chat.append(el('div', { class: 'burbuja entra-msg' }, 'Llegamos. Conectando la manguera al depósito principal.', el('small', { text: `${P.nombre} · ${hora(a.llego)}` })));
      if (est === 'reabastecido') UI.chat.append(el('div', { class: 'burbuja sale' }, 'Gracias. El sensor ya marca el depósito lleno; la visita quedó registrada.', el('small', { text: `AquaVida · ${hora(a.reabastecido)}` })));
    }
  }

  // Historial
  clear(UI.historial);
  if (!r.avisos.length) UI.historial.append(el('li', { class: 'muted', text: 'Sin visitas todavía.' }));
  for (const h of r.avisos) {
    UI.historial.append(el('li', {}, el('div', {}, el('b', { text: `${h.dispenser_id} · ${TIPO[h.tipo]} · ${Math.round(h.nivel * 100)} %` }), el('div', { class: 'small muted', text: dateTime(h.creado) })),
      el('span', { class: `pill ${h.estado === 'reabastecido' ? 'ok' : 'warn'}`, text: ESTADO_TXT[h.estado] || h.estado })));
  }
}
function tickCuenta() {
  if (!UI.cuentaTxt) return;
  UI.cuentaTxt.textContent = UI.llega ? mmss(Math.max(0, Math.round((UI.llega - (Date.now() + skew)) / 1000))) : '…';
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

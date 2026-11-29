import { api, setCsrf, el, clear, money, money0, n0, n1, dateTime, bottlesText, toast, alertBox, setBusy, newIdem, dropIcon, icon, countFromZero } from './lib.js';

const main = document.getElementById('main');
let me = null;
let poll = null;
let messageHandler = null;

const KIND = { recarga: 'Recarga', compra: 'Compra de agua', reembolso: 'Reembolso', ajuste: 'Saldo de prueba' };
const EVENTS = {
  registro: 'Cuenta creada', login: 'Inicio de sesión', logout: 'Cierre de sesión', login_fallido: 'Intento de inicio fallido',
  login_bloqueado: 'Intento con la cuenta bloqueada', cuenta_bloqueada: 'Cuenta bloqueada por intentos fallidos', '2fa_fallido': 'Código 2FA incorrecto',
  confirmacion_fallida: 'Confirmación de contraseña fallida', tarjeta_agregada: 'Tarjeta agregada', tarjeta_eliminada: 'Tarjeta eliminada',
  recarga: 'Recarga de saldo', recarga_rechazada: 'Recarga rechazada', compra: 'Compra de agua', contrasena_cambiada: 'Contraseña cambiada',
  '2fa_activada': 'Verificación en dos pasos activada', '2fa_desactivada': 'Verificación en dos pasos desactivada', sesiones_cerradas: 'Otras sesiones cerradas',
};
const TEST_CARDS = [
  ['4242 4242 4242 4242', 'Visa · aprobada'], ['5555 5555 5555 4444', 'Mastercard · aprobada'],
  ['4000 0000 0000 0002', 'Visa · rechazada por el banco'], ['4000 0000 0000 9995', 'Visa · fondos insuficientes'],
];

let estadoTimer = null;
function stopAll() {
  if (poll) { clearInterval(poll); poll = null; }
  if (estadoTimer) { clearInterval(estadoTimer); estadoTimer = null; }
  if (messageHandler) { window.removeEventListener('message', messageHandler); messageHandler = null; }
}
function setBalance(cents) {
  if (typeof cents !== 'number') return;
  me.balance_cents = cents;
  document.getElementById('balance').textContent = money(cents);
}
const kpi = (label, value) => el('div', { class: 'kpi' }, el('span', { text: label }), el('b', { text: value }));
const card = (...kids) => el('section', { class: 'card stack entra' }, ...kids); // entra: aparece suavemente (panel.css)

async function boot() {
  try { me = await api('/api/me'); } catch { return; }
  setCsrf(me.csrf);
  setBalance(me.balance_cents);
  document.getElementById('nav-admin').hidden = me.role !== 'admin';
  document.getElementById('logout').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST', body: {} }); } finally { location.replace('/login'); }
  });
  window.addEventListener('hashchange', route);
  route();
}

function route() {
  stopAll();
  const [name, ...args] = (location.hash.slice(1) || 'inicio').split('/');
  const views = { inicio, dispensar, recargar, tarjetas, seguridad };
  const view = views[name] ? name : 'inicio';
  document.querySelectorAll('.nav a[data-r]').forEach((a) => (a.dataset.r === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  clear(main);
  views[view](args).catch((x) => main.append(alertBox('error', x.message)));
  main.focus({ preventScroll: true });
}

/* ---------------- Inicio ---------------- */
async function inicio() {
  const r = await api('/api/resumen');
  setBalance(r.balance_cents);
  const movs = el('ul', { class: 'list' });
  if (!r.movimientos.length) movs.append(el('li', { class: 'muted', text: 'Todavía no hay movimientos.' }));
  for (const m of r.movimientos) {
    const entra = m.amount_cents > 0;
    movs.append(el('li', {},
      el('div', { class: 'mov' }, el('span', { class: `mov-ic ${entra ? 'in' : ''}` }, icon(entra ? 'entra' : 'gota', 18)),
        el('div', {}, el('b', { text: KIND[m.kind] || m.kind }), el('div', { class: 'small muted', text: `${m.description || ''} · ${dateTime(m.created_at)}` }))),
      el('span', { class: `amount ${entra ? 'pos' : ''}`, text: `${entra ? '+' : '−'}${money(Math.abs(m.amount_cents))}` })));
  }
  // Tarjeta de saldo con las mismas olas del inicio de sesión (olas.js) y números que cuentan al entrar
  const saldo = el('span', { class: 'big-balance', text: money(0) });
  const kpi2 = (ic, label, value, fmt, eco) => { const b = el('b', { text: fmt(0) }); countFromZero(b, value, fmt);
    return el('div', { class: 'kpi2' }, el('span', { class: `ic ${eco ? 'eco' : ''}` }, icon(ic)), el('div', {}, el('span', { text: label }), b)); };
  const anim = (node, i) => { node.classList.add('entra'); node.style.setProperty('--i', String(i)); return node; };
  main.append(
    anim(el('section', { class: 'card stack saldo-hero' }, el('canvas', { class: 'olas-hero', 'data-olas': '', 'aria-hidden': 'true' }),
      el('p', { class: 'hola', text: `Hola, ${me.name}` }),
      el('p', { class: 'section-title', text: 'Saldo disponible' }),
      el('div', { class: 'row between' }, saldo,
        el('div', { class: 'row' }, el('a', { class: 'btn primary', href: '#dispensar', text: 'Dispensar agua' }), el('a', { class: 'btn', href: '#recargar', text: 'Recargar saldo' })))), 0),
    anim(el('div', { class: 'kpis' },
      kpi2('hoja', 'Botellas evitadas', r.bottles, (x) => n1(x), true),
      kpi2('gota', 'Agua servida', r.ml_total / 1000, (x) => `${n1(x)} L`),
      kpi2('botella', 'Plástico evitado', r.plastic_g, (x) => `${n0(Math.round(x))} g`, true)), 1),
    estadoDispensadores(),
    anim(card(el('h2', { text: 'Movimientos recientes' }), movs), 2),
    anim(el('section', { class: 'card row' }, dropIcon(),
      el('div', { class: 'stack' },
        el('b', { text: `Comunidad UCE: ${n0(r.comunidad.botellas)} botellas evitadas` }),
        el('p', { class: 'small muted', text: `${n0(r.comunidad.litros)} L servidos con AquaVida. Cada recarga de 500 mL es una botella plástica menos en nuestros mares e imbornales.` }))), 3),
  );
  countFromZero(saldo, r.balance_cents, (x) => money(Math.round(x)));
  window.dispatchEvent(new Event('av-olas')); // arranca las olas de la tarjeta recién creada
}

/* ---------------- Estado de los dispensadores (lo que ve el cliente) ---------------- */
// Muestra si cada dispensador está disponible, en mantenimiento (por ejemplo, el proveedor rellenando) o sin agua.
function estadoDispensadores() {
  const list = el('ul', { class: 'list' });
  const box = el('section', { class: 'card stack entra' }, el('div', { class: 'seccion' }, el('h2', { text: 'Dispensadores' }),
    el('span', { class: 'envivo' }, el('i'), 'En vivo')), list);
  const pintar = async () => {
    let ds;
    try { ds = (await api('/api/simulador/dispensadores')).dispensadores; } catch { return; }
    const info = await Promise.all(ds.map((d) => api(`/api/simulador/dispensadores/${encodeURIComponent(d.id)}`).catch(() => null)));
    clear(list);
    for (const d of info.filter(Boolean)) {
      const v = d.aviso;
      const [cls, txt] = d.state === 'mantenimiento' ? ['warn', 'En mantenimiento'] : d.state === 'disponible' ? ['ok', 'Disponible']
        : d.state === 'dispensando' ? ['neutral', 'Sirviendo agua'] : ['err', 'Fuera de servicio'];
      let det = `Agua fría a ${n1(d.temp)} °C · depósito ${Math.round(d.level_main * 100)} %`;
      if (d.state === 'mantenimiento') {
        det = v && v.estado === 'en_sitio'
          ? (d.llenando ? `El proveedor está rellenando el depósito: ${Math.round(d.level_main * 100)} %. Vuelve en unos minutos.` : 'Llegó el proveedor de agua: está conectando la manguera.')
          : `${d.mantenimiento}. Vuelve más tarde.`;
      } else if (v && v.estado === 'confirmado') det += ` · El proveedor viene en camino a rellenarlo`;
      list.append(el('li', {}, el('div', { class: 'mov' }, el('span', { class: `mov-ic ${d.state === 'disponible' ? 'in' : ''}` }, icon(d.state === 'mantenimiento' ? 'camion' : 'gota', 18)),
        el('div', {}, el('b', { text: `${d.name} · ${d.location}` }), el('div', { class: 'small muted', text: det }))),
      el('span', { class: `pill ${cls}`, text: txt })));
    }
  };
  pintar(); estadoTimer = setInterval(pintar, 2500);
  return box;
}

/* ---------------- Dispensar ---------------- */
async function dispensar(args) {
  const box = card();
  main.append(box, estadoDispensadores());
  step1(box, (args[0] || '').toUpperCase());
}
function step1(box, prefill) {
  clear(box);
  const input = el('input', { id: 'code', class: 'code', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-describedby': 'code-hint', required: true });
  input.value = prefill.replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const err = el('div', { class: 'alert error', role: 'alert', hidden: true });
  const btn = el('button', { class: 'btn primary block', type: 'submit', text: 'Continuar' });
  const form = el('form', { class: 'stack', novalidate: true },
    el('label', { for: 'code' }, 'Código del dispensador', input,
      el('span', { class: 'hint', id: 'code-hint', text: 'Son 6 caracteres debajo del QR de la pantalla. Si escaneas el QR con la cámara, se llena solo.' })),
    err, btn);
  box.append(
    el('h2', { text: 'Dispensar agua' }),
    el('p', { class: 'muted small', text: '1. Vincula el dispensador  ·  2. Elige el volumen  ·  3. Coloca tu botella' }),
    form,
    el('p', { class: 'small muted' }, 'Sin el hardware: ', el('a', { href: '/simulador', target: '_blank', rel: 'noopener', text: 'abre el simulador del dispensador' }), ' para ver el código.'));
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); err.hidden = true;
    if (input.value.length !== 6) { err.textContent = 'El código tiene 6 caracteres.'; err.hidden = false; return; }
    setBusy(btn, true, 'Vinculando…');
    try {
      const r = await api('/api/dispensar/vincular', { method: 'POST', body: { code: input.value } });
      setBalance(r.balance_cents);
      if (location.hash !== '#dispensar') history.replaceState(null, '', '#dispensar');
      step2(box, input.value, r.dispenser);
    } catch (x) { err.textContent = x.message; err.hidden = false; setBusy(btn, false); }
  });
  if (input.value.length === 6) form.requestSubmit(); else input.focus();
}
function step2(box, code, d) {
  clear(box);
  let sel = null; const idem = newIdem();
  const err = el('div', { class: 'alert error', role: 'alert', hidden: true });
  const low = el('div', { class: 'alert warn', hidden: true }, 'Tu saldo no alcanza para ese volumen. ', el('a', { href: '#recargar', text: 'Recarga aquí' }), '.');
  const pay = el('button', { class: 'btn primary block', type: 'button', disabled: true, text: 'Elige un volumen' });
  const opts = el('div', { class: 'choice', role: 'group', 'aria-label': 'Volumen' });
  const update = () => {
    const enough = !!sel && me.balance_cents >= sel.price_cents;
    pay.disabled = !enough;
    pay.textContent = sel ? `Pagar ${money(sel.price_cents)} y dispensar ${sel.ml} mL` : 'Elige un volumen';
    low.hidden = !sel || enough;
  };
  for (const v of me.volumes) {
    const b = el('button', { type: 'button', 'aria-pressed': 'false' },
      el('b', { text: `${v.ml} mL` }), el('span', { class: 'price', text: money0(v.price_cents) }), el('br'),
      el('span', { class: 'eco', text: `= ${bottlesText(v.ml, me.bottle_ml)}` }));
    b.addEventListener('click', () => { sel = v; opts.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); update(); });
    opts.append(b);
  }
  pay.addEventListener('click', async () => {
    err.hidden = true; setBusy(pay, true, 'Autorizando…');
    try {
      const r = await api('/api/pedidos', { method: 'POST', body: { code, ml: sel.ml, idem } });
      setBalance(me.balance_cents - r.order.price_cents);
      step3(box, r.order, d);
    } catch (x) {
      err.textContent = x.message; err.hidden = false; setBusy(pay, false); update();
      if (x.status === 409) err.append(' ', el('button', { class: 'link-btn', type: 'button', text: 'Escribir el código nuevo', onclick: () => step1(box, '') }));
    }
  });
  box.append(
    el('div', { class: 'row between' },
      el('div', {}, el('h2', { text: d.name }), el('p', { class: 'muted small', text: `${d.location} · listo para servir` })),
      el('span', { class: 'pill ok', text: 'Vinculado' })),
    el('p', { class: 'section-title', text: '¿Cuánta agua quieres?' }), opts,
    el('p', { class: 'small muted', text: `Saldo disponible: ${money(me.balance_cents)}` }), low, err, pay,
    el('button', { class: 'link-btn small', type: 'button', text: 'Cancelar', onclick: () => step1(box, '') }));
}
function step3(box, order, d) {
  clear(box);
  const pct = el('div', { class: 'dispense-big', text: 'Faltan 100 %' });
  const mlTxt = el('p', { class: 'muted num' });
  const fillEl = el('i');
  const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Agua servida' }, fillEl);
  const status = el('p', { class: 'small muted', text: 'Coloca tu botella bajo la boquilla. El agua pasa por la lámpara UV y el sensor de flujo mide cada mililitro.' });
  const drop = dropIcon('drop bounce');
  const title = el('p', { class: 'section-title', text: `Dispensando · ${d.name}` });
  box.append(
    el('div', { class: 'row' }, drop, el('div', {}, title, pct)),
    mlTxt, bar, el('div', { class: 'alert ok', text: `Estás economizando ${bottlesText(order.ml, me.bottle_ml)}` }), status);
  const render = (o) => {
    const done = o.status === 'completado';
    const f = done ? 1 : Math.min(1, o.dispensed_ml / o.ml);
    pct.textContent = done ? '¡Listo!' : `Faltan ${Math.round((1 - f) * 100)} %`;
    mlTxt.textContent = `${n0(done ? o.ml : o.dispensed_ml)} de ${n0(o.ml)} mL`;
    fillEl.style.width = `${f * 100}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  };
  render(order);
  poll = setInterval(async () => {
    try {
      const r = await api(`/api/pedidos/${encodeURIComponent(order.id)}`);
      render(r.order); setBalance(r.balance_cents);
      if (r.order.status === 'completado') {
        clearInterval(poll); poll = null; drop.classList.remove('bounce'); bar.classList.add('ok');
        title.textContent = `Servido · ${d.name}`;
        const g = Math.round((r.order.ml / me.bottle_ml) * 12);
        status.replaceWith(el('div', { class: 'stack' },
          el('div', { class: 'alert ok', text: `¡Gracias por recargar en AquaVida! Con tus ${r.order.ml} mL de hoy evitaste ${bottlesText(r.order.ml, me.bottle_ml)} plástica (${g} g de PET).` }),
          el('div', { class: 'row' },
            el('button', { class: 'btn primary', type: 'button', text: 'Servir otra vez', onclick: () => step1(box, '') }),
            el('a', { class: 'btn', href: '#inicio', text: 'Ir al inicio' }))));
      } else if (r.order.status === 'reembolsado') {
        clearInterval(poll); poll = null; drop.classList.remove('bounce');
        status.replaceWith(alertBox('warn', 'El dispensador no pudo completar el pedido. Te devolvimos el saldo.'));
      }
    } catch (x) { clearInterval(poll); poll = null; box.append(alertBox('error', x.message)); }
  }, 600);
}

/* ---------------- Recargar ---------------- */
async function recargar() {
  const { cards } = await api('/api/tarjetas');
  const box = card(el('h2', { text: 'Recargar saldo' }),
    el('p', { class: 'muted small', text: `Saldo actual: ${money(me.balance_cents)}. Puedes recargar de ${money0(me.recharge.min)} a ${money0(me.recharge.max)} por vez.` }));
  main.append(box);
  if (!cards.length) {
    box.append(alertBox('info', 'Para recargar primero guarda una tarjeta.'), el('a', { class: 'btn primary', href: '#tarjetas', text: 'Agregar tarjeta' }));
    return;
  }
  let amount = 20000; let cardId = cards[0].id; let idem = newIdem();
  const chips = el('div', { class: 'choice', role: 'group', 'aria-label': 'Monto' });
  const other = el('input', { id: 'otro', type: 'number', min: me.recharge.min / 100, max: me.recharge.max / 100, step: 1, inputmode: 'numeric', placeholder: 'Otro monto (RD$)' });
  const confirmBtn = el('button', { class: 'btn primary block', type: 'button' });
  const result = el('div');
  const refresh = () => { confirmBtn.textContent = `Recargar ${money(amount)}`; confirmBtn.disabled = !(amount >= me.recharge.min && amount <= me.recharge.max); };
  for (const a of [10000, 20000, 50000, 100000]) {
    const b = el('button', { type: 'button', 'aria-pressed': String(a === amount) }, el('b', { text: money0(a) }));
    b.addEventListener('click', () => { amount = a; other.value = ''; chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); refresh(); });
    chips.append(b);
  }
  other.addEventListener('input', () => {
    chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    amount = Math.round(Number(other.value) || 0) * 100; refresh();
  });
  const cardList = el('div', { class: 'stack', role: 'radiogroup', 'aria-label': 'Tarjeta' });
  for (const c of cards) {
    const id = `card-${c.id}`;
    const radio = el('input', { type: 'radio', name: 'card', id, value: c.id, checked: c.id === cardId });
    radio.addEventListener('change', () => { cardId = c.id; });
    cardList.append(el('label', { for: id, class: 'row' }, radio, el('span', { class: 'cardicon', text: c.brand === 'Mastercard' ? 'MC' : c.brand.toUpperCase().slice(0, 4) }),
      el('span', { text: `${c.brand} •••• ${c.last4}` }), el('span', { class: 'small muted', text: `vence ${String(c.exp_month).padStart(2, '0')}/${c.exp_year}` })));
  }
  confirmBtn.addEventListener('click', async () => {
    clear(result); setBusy(confirmBtn, true, 'Procesando pago…');
    try {
      const r = await api('/api/recargas', { method: 'POST', body: { amount_cents: amount, card_id: cardId, idem } });
      idem = newIdem();
      if (r.status === 'aprobada') { setBalance(r.balance_cents); result.append(alertBox('ok', `Recarga aprobada. Tu nuevo saldo es ${money(r.balance_cents)}.`)); toast('Recarga aprobada'); }
      else result.append(alertBox('error', r.reason || 'La tarjeta fue rechazada.'));
    } catch (x) { result.append(alertBox('error', x.message)); }
    finally { setBusy(confirmBtn, false); refresh(); }
  });
  refresh();
  box.append(el('p', { class: 'section-title', text: 'Monto' }), chips, el('label', { for: 'otro' }, 'Otro monto', other),
    el('p', { class: 'section-title', text: 'Pagar con' }), cardList,
    el('p', { class: 'small muted', text: 'Por seguridad te pediremos tu contraseña si hace más de 10 minutos que la confirmaste.' }),
    confirmBtn, result);
}

/* ---------------- Tarjetas ---------------- */
async function tarjetas() {
  const { cards } = await api('/api/tarjetas');
  const box = card(el('h2', { text: 'Tarjetas guardadas' }),
    el('p', { class: 'muted small', text: 'AquaVida sólo guarda la marca, los últimos 4 dígitos y el vencimiento. El número completo y el CVC se escriben en un formulario aislado de la bóveda de pagos y nunca llegan a nuestros servidores.' }));
  main.append(box);
  const list = el('ul', { class: 'list' });
  if (!cards.length) list.append(el('li', { class: 'muted', text: 'No tienes tarjetas guardadas.' }));
  for (const c of cards) {
    const del = el('button', { class: 'btn danger', type: 'button', text: 'Eliminar' });
    let armed = false;
    del.addEventListener('click', async () => {
      if (!armed) { armed = true; del.textContent = 'Confirmar eliminación'; return; }
      setBusy(del, true, 'Eliminando…');
      try { await api(`/api/tarjetas/${c.id}`, { method: 'DELETE' }); toast('Tarjeta eliminada'); route(); }
      catch (x) { toast(x.message, 'error'); setBusy(del, false); }
    });
    list.append(el('li', {},
      el('div', { class: 'cardline' }, el('span', { class: 'cardicon', text: c.brand === 'Mastercard' ? 'MC' : c.brand.toUpperCase().slice(0, 4) }),
        el('div', {}, el('b', { text: `${c.brand} •••• ${c.last4}` }), el('div', { class: 'small muted', text: `${c.holder} · vence ${String(c.exp_month).padStart(2, '0')}/${c.exp_year}` }))),
      del));
  }
  const addBtn = el('button', { class: 'btn primary', type: 'button', text: 'Agregar tarjeta' });
  const area = el('div', { class: 'stack' });
  addBtn.addEventListener('click', async () => {
    setBusy(addBtn, true, 'Abriendo formulario seguro…');
    try {
      const r = await api('/api/tarjetas/iniciar', { method: 'POST', body: {} });
      addBtn.hidden = true;
      const frame = el('iframe', { class: 'vault-frame', src: r.url, title: 'Formulario seguro de tarjeta', sandbox: 'allow-scripts allow-forms allow-same-origin', referrerpolicy: 'no-referrer' });
      clear(area).append(frame);
      if (me.demo) {
        const t = el('table', {}, el('thead', {}, el('tr', {}, el('th', { text: 'Tarjeta de prueba' }), el('th', { text: 'Resultado al recargar' }))),
          el('tbody', {}, ...TEST_CARDS.map(([n, d]) => el('tr', {}, el('td', { class: 'num', text: n }), el('td', { text: d })))));
        area.append(el('p', { class: 'small muted', text: 'Usa cualquier nombre, una fecha futura y cualquier CVC de 3 dígitos.' }), el('div', { class: 'tw' }, t));
      }
      area.append(el('button', { class: 'btn', type: 'button', text: 'Cancelar', onclick: () => route() }));
      messageHandler = async (e) => {
        if (e.origin !== me.vault_origin || e.source !== frame.contentWindow) return;
        const d = e.data;
        if (!d || d.type !== 'aquavida:card-token' || typeof d.token !== 'string') return;
        try { await api('/api/tarjetas', { method: 'POST', body: { token: d.token } }); toast('Tarjeta guardada'); route(); }
        catch (x) { toast(x.message, 'error'); }
      };
      window.addEventListener('message', messageHandler);
    } catch (x) { toast(x.message, 'error'); setBusy(addBtn, false); }
  });
  box.append(list, addBtn, area);
}

/* ---------------- Seguridad ---------------- */
async function seguridad() {
  // Contraseña
  const cur = el('input', { id: 'pw-actual', type: 'password', autocomplete: 'current-password', maxlength: 128 });
  const nw = el('input', { id: 'pw-nueva', type: 'password', autocomplete: 'new-password', maxlength: 128, minlength: 10 });
  const nw2 = el('input', { id: 'pw-nueva2', type: 'password', autocomplete: 'new-password', maxlength: 128 });
  const pwMsg = el('div'); const pwBtn = el('button', { class: 'btn primary', type: 'submit', text: 'Cambiar contraseña' });
  const pwForm = el('form', { class: 'stack', novalidate: true },
    el('label', { for: 'pw-actual' }, 'Contraseña actual', cur),
    el('label', { for: 'pw-nueva' }, 'Nueva contraseña', nw, el('span', { class: 'hint', text: 'Mínimo 10 caracteres. Al cambiarla se cierran tus otras sesiones.' })),
    el('label', { for: 'pw-nueva2' }, 'Repite la nueva contraseña', nw2), pwMsg, el('div', {}, pwBtn));
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault(); clear(pwMsg);
    if (nw.value !== nw2.value) return pwMsg.append(alertBox('error', 'Las contraseñas nuevas no coinciden.'));
    setBusy(pwBtn, true, 'Guardando…');
    try { await api('/api/seguridad/contrasena', { method: 'POST', body: { actual: cur.value, nueva: nw.value } }); pwForm.reset(); pwMsg.append(alertBox('ok', 'Contraseña actualizada. Cerramos tus otras sesiones.')); }
    catch (x) { pwMsg.append(alertBox('error', x.message)); }
    finally { setBusy(pwBtn, false); }
  });
  main.append(card(el('h2', { text: 'Contraseña' }), pwForm));

  // 2FA
  const tf = card(el('h2', { text: 'Verificación en dos pasos' }));
  main.append(tf);
  if (!me.totp_enabled) {
    tf.append(el('p', { class: 'muted small', text: 'Además de tu contraseña, se pedirá un código de 6 dígitos de una app como Google Authenticator o Microsoft Authenticator.' }));
    const start = el('button', { class: 'btn primary', type: 'button', text: 'Activar' });
    const area = el('div', { class: 'stack' });
    start.addEventListener('click', async () => {
      setBusy(start, true, 'Generando…');
      try {
        const r = await api('/api/seguridad/2fa/iniciar', { method: 'POST', body: {} });
        start.hidden = true;
        const code = el('input', { id: 'tf-code', class: 'code', inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code' });
        const msg = el('div'); const ok = el('button', { class: 'btn primary', type: 'submit', text: 'Confirmar y activar' });
        const f = el('form', { class: 'stack', novalidate: true }, el('label', { for: 'tf-code' }, 'Código de la app', code), msg, el('div', {}, ok));
        f.addEventListener('submit', async (e) => {
          e.preventDefault(); clear(msg); setBusy(ok, true, 'Verificando…');
          try { await api('/api/seguridad/2fa/activar', { method: 'POST', body: { code: code.value.trim() } }); me.totp_enabled = true; toast('Verificación en dos pasos activada'); route(); }
          catch (x) { msg.append(alertBox('error', x.message)); setBusy(ok, false); }
        });
        clear(area).append(el('p', { class: 'small', text: '1. Escanea este código QR con tu app de autenticación.' }),
          el('img', { src: r.qr, width: 200, height: 200, alt: 'Código QR para la app de autenticación' }),
          el('p', { class: 'small muted' }, 'O escribe esta clave: ', el('span', { class: 'num', text: r.secret })),
          el('p', { class: 'small', text: '2. Escribe el código de 6 dígitos que muestra la app.' }), f);
        code.focus();
      } catch (x) { toast(x.message, 'error'); setBusy(start, false); }
    });
    tf.append(el('div', {}, start), area);
  } else {
    tf.append(el('p', {}, el('span', { class: 'pill ok', text: 'Activa' }), ' Se pide un código al iniciar sesión.'));
    const pw = el('input', { id: 'tf-pw', type: 'password', autocomplete: 'current-password', maxlength: 128 });
    const code = el('input', { id: 'tf-off', inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code' });
    const msg = el('div'); const off = el('button', { class: 'btn danger', type: 'submit', text: 'Desactivar' });
    const f = el('form', { class: 'stack', novalidate: true }, el('label', { for: 'tf-pw' }, 'Contraseña', pw), el('label', { for: 'tf-off' }, 'Código actual de la app', code), msg, el('div', {}, off));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); clear(msg); setBusy(off, true, 'Desactivando…');
      try { await api('/api/seguridad/2fa/desactivar', { method: 'POST', body: { password: pw.value, code: code.value.trim() } }); me.totp_enabled = false; toast('Verificación en dos pasos desactivada', 'warn'); route(); }
      catch (x) { msg.append(alertBox('error', x.message)); setBusy(off, false); }
    });
    tf.append(f);
  }

  // Sesiones y actividad
  const [{ sesiones }, { eventos }] = await Promise.all([api('/api/seguridad/sesiones'), api('/api/seguridad/actividad')]);
  const sl = el('ul', { class: 'list' });
  for (const s of sesiones) {
    sl.append(el('li', {}, el('div', {}, el('b', { text: s.actual ? 'Este dispositivo' : 'Otro dispositivo' }),
      el('div', { class: 'small muted', text: `${(s.ua || 'Navegador').slice(0, 70)} · última actividad ${dateTime(s.last_seen)}` })),
    s.actual ? el('span', { class: 'pill ok', text: 'Actual' }) : el('span')));
  }
  const closeOthers = el('button', { class: 'btn', type: 'button', text: 'Cerrar las demás sesiones', disabled: sesiones.length < 2 });
  closeOthers.addEventListener('click', async () => {
    try { const r = await api('/api/seguridad/sesiones/cerrar-otras', { method: 'POST', body: {} }); toast(`Se cerraron ${r.cerradas} sesiones`); route(); }
    catch (x) { toast(x.message, 'error'); }
  });
  main.append(card(el('h2', { text: 'Sesiones activas' }), sl, el('div', {}, closeOthers)));

  const al = el('ul', { class: 'list' });
  for (const ev of eventos) {
    const risky = /fallid|bloque|eliminada|desactivada|rechazada/.test(ev.event);
    al.append(el('li', {}, el('div', {}, el('b', { text: EVENTS[ev.event] || ev.event }),
      el('div', { class: 'small muted', text: `${ev.detail ? ev.detail + ' · ' : ''}${dateTime(ev.created_at)}` })),
    el('span', { class: `pill ${risky ? 'warn' : 'neutral'}`, text: risky ? 'Revisar' : 'OK' })));
  }
  main.append(card(el('h2', { text: 'Actividad reciente' }), el('p', { class: 'small muted', text: 'Si ves algo que no reconoces, cambia tu contraseña y cierra las demás sesiones.' }), al));
}

boot();

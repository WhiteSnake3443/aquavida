// Utilidades comunes. Todo el texto se inserta con textContent (nunca innerHTML) para evitar XSS.
let csrf = null;
export const setCsrf = (t) => { csrf = t; };

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}

export async function api(path, { method = 'GET', body, reauth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' });
  } catch {
    throw new ApiError('No hay conexión con el servidor.', 0);
  }
  let data = null;
  try { data = await res.json(); } catch { /* sin cuerpo */ }
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    location.href = '/login';
    throw new ApiError('Tu sesión terminó. Inicia sesión de nuevo.', 401);
  }
  if (res.status === 403 && data?.code === 'reauth' && reauth) {
    if (await confirmPassword()) return api(path, { method, body, reauth: false });
    throw new ApiError('Acción cancelada.', 403);
  }
  if (!res.ok) throw new ApiError(data?.error || 'Ocurrió un error. Intenta de nuevo.', res.status, data);
  return data;
}

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return n;
}
export const clear = (n) => { while (n.firstChild) n.firstChild.remove(); return n; };

const fmt2 = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat('es-DO', { maximumFractionDigits: 0 });
const fmt1 = new Intl.NumberFormat('es-DO', { maximumFractionDigits: 1 });
export const money = (cents) => 'RD$' + fmt2.format(cents / 100);
export const money0 = (cents) => 'RD$' + fmt0.format(cents / 100);
export const n0 = (v) => fmt0.format(v);
export const n1 = (v) => fmt1.format(v);
export const dateTime = (ms) => new Date(ms).toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function bottlesText(ml, bottleMl = 500) {
  const b = ml / bottleMl;
  if (b === 0.5) return 'media botellita';
  if (b === 1) return '1 botellita';
  if (b === 1.5) return '1½ botellitas';
  return `${n1(b)} botellitas`;
}

export function alertBox(kind, text) { return el('div', { class: `alert ${kind}`, role: kind === 'error' ? 'alert' : 'status', text }); }

let toastTimer;
export function toast(text, kind = 'ok') {
  let host = document.getElementById('toast');
  if (!host) { host = el('div', { id: 'toast', 'aria-live': 'polite' }); document.body.append(host); }
  clear(host).append(alertBox(kind, text));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => clear(host), 4000);
}

export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Procesando…'; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

// Pide la contraseña para acciones sensibles (agregar tarjeta, recargar, 2FA).
export function confirmPassword() {
  return new Promise((resolve) => {
    const input = el('input', { type: 'password', id: 'reauth-pw', autocomplete: 'current-password', required: true, maxlength: 128 });
    const err = el('div', { class: 'alert error', hidden: true, role: 'alert' });
    const ok = el('button', { class: 'btn primary', type: 'submit', text: 'Confirmar' });
    const cancel = el('button', { class: 'btn', type: 'button', text: 'Cancelar' });
    const form = el('form', { class: 'stack', method: 'dialog' },
      el('h2', { text: 'Confirma tu contraseña' }),
      el('p', { class: 'muted small', text: 'Por seguridad la pedimos antes de acciones con dinero o con tus tarjetas.' }),
      el('label', { for: 'reauth-pw' }, 'Contraseña', input), err, el('div', { class: 'row' }, ok, cancel));
    const dlg = el('dialog', {}, form);
    document.body.append(dlg);
    const done = (v) => { dlg.close(); dlg.remove(); resolve(v); };
    cancel.addEventListener('click', () => done(false));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.hidden = true; setBusy(ok, true, 'Verificando…');
      try { await api('/api/auth/confirmar', { method: 'POST', body: { password: input.value }, reauth: false }); done(true); }
      catch (x) { err.textContent = x.message; err.hidden = false; setBusy(ok, false); input.select(); }
    });
    dlg.showModal(); input.focus();
  });
}

export function dropIcon(cls = 'drop') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 34 38'); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); svg.append(n); };
  add('path', { d: 'M17 1C17 1 3 16 3 24a14 14 0 0 0 28 0C31 16 17 1 17 1Z', fill: '#1fa3cf' });
  add('circle', { cx: 12, cy: 23, r: 2.3, fill: '#fff' }); add('circle', { cx: 22, cy: 23, r: 2.3, fill: '#fff' });
  add('path', { d: 'M12.5 29q4.5 3.5 9 0', stroke: '#fff', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' });
  return svg;
}
export function newIdem() { return crypto.randomUUID(); }

// Íconos SVG de trazo (sin emojis). Cada uno es una lista de trazos en una grilla de 24×24.
const ICONOS = {
  gota: ['M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z'],
  botella: ['M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3V2z', 'M8 12h8'],
  hoja: ['M5 19c0-8 6-14 15-14 0 9-6 15-14 15', 'M5 19c3-4 6-7 10-9'],
  dinero: ['M3 7h18v10H3z', 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M6 10v4M18 10v4'],
  usuarios: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21c0-4 3-6 7-6s7 2 7 6', 'M17 3.5a4 4 0 0 1 0 7', 'M19 15c2 .6 3 2.6 3 6'],
  vaso: ['M5 4h14l-2 16H7L5 4z', 'M6 9h12'],
  termometro: ['M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z', 'M12 9v7'],
  nieve: ['M12 2v20M4.9 6l14.2 12M4.9 18L19.1 6', 'M9 4l3 2 3-2M9 20l3-2 3 2'],
  sensor: ['M4 12a8 8 0 0 1 16 0', 'M7.5 12a4.5 4.5 0 0 1 9 0', 'M12 12v8', 'M9 20h6'],
  chip: ['M7 7h10v10H7z', 'M10 10h4v4h-4z', 'M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4'],
  servidor: ['M4 4h16v6H4zM4 14h16v6H4z', 'M8 7h.01M8 17h.01'],
  camion: ['M2 6h11v10H2z', 'M13 10h4l4 4v2h-8z', 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  mensaje: ['M4 5h16v11H8l-4 4V5z', 'M8 9h8M8 12h5'],
  entra: ['M12 4v12', 'M7 11l5 5 5-5', 'M5 20h14'],
  sale: ['M12 20V8', 'M7 13l5-5 5 5', 'M5 4h14'],
  campana: ['M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2z', 'M10 20a2 2 0 0 0 4 0'],
  check: ['M5 12l4 4 10-10'],
};
export function icon(name, size = 20) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const d of ICONOS[name] || []) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p); }
  return svg;
}

// Cuenta animada hasta un número (se salta con "reducir movimiento").
const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export function countTo(node, value, format) {
  const from = Number(node.dataset.v ?? NaN);
  node.dataset.v = String(value);
  if (!Number.isFinite(from) || rmQuery.matches || from === value) { node.textContent = format(value); return; }
  const t0 = performance.now(), dur = 700;
  const step = (now) => {
    if (node.dataset.v !== String(value)) return; // llegó otro valor
    const k = Math.min(1, (now - t0) / dur); const e = 1 - (1 - k) ** 3;
    node.textContent = format(from + (value - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Primera vez: cuenta desde 0
export function countFromZero(node, value, format) { node.dataset.v = '0'; node.textContent = format(0); countTo(node, value, format); }

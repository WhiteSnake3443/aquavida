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

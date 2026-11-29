import { api, el, setBusy } from './lib.js';

const $ = (id) => document.getElementById(id);
function showError(box, msg) { box.textContent = msg; box.hidden = false; }

// Adónde ir después de entrar: sólo páginas propias conocidas (evita redirecciones abiertas).
const PERMITIDAS = ['/app', '/admin', '/simulador', '/modelo-3d'];
function destino(role) {
  const next = new URLSearchParams(location.search).get('next');
  if (next) {
    try {
      const u = new URL(next, location.origin);
      if (u.origin === location.origin && PERMITIDAS.includes(u.pathname)) return u.pathname + u.search;
    } catch { /* ignorado */ }
  }
  return role === 'admin' ? '/admin' : '/app';
}

// Mostrar u ocultar la contraseña
$('ver-clave').addEventListener('click', (e) => {
  const pw = $('password'); const ver = pw.type === 'password';
  pw.type = ver ? 'text' : 'password';
  e.currentTarget.textContent = ver ? 'Ocultar' : 'Mostrar';
  e.currentTarget.setAttribute('aria-pressed', String(ver));
});

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('login-error'); box.hidden = true;
  const email = $('email').value.trim(); const password = $('password').value;
  if (!email || !password) { showError(box, 'Escribe tu correo y tu contraseña.'); (email ? $('password') : $('email')).focus(); return; }
  setBusy($('login-btn'), true, 'Entrando…');
  try {
    const r = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    $('password').value = '';
    if (r.twofa) { $('step-login').hidden = true; $('demo').hidden = true; $('step-2fa').hidden = false; $('code').focus(); }
    else location.replace(destino(r.role));
  } catch (x) { showError(box, x.message); $('password').focus(); }
  finally { setBusy($('login-btn'), false); document.querySelectorAll('.rol').forEach((b) => { b.disabled = false; }); }
});

$('twofa-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('twofa-error'); box.hidden = true;
  setBusy($('twofa-btn'), true, 'Verificando…');
  try { const r = await api('/api/auth/2fa', { method: 'POST', body: { code: $('code').value.trim() } }); location.replace(destino(r.role)); }
  catch (x) {
    showError(box, x.message);
    if (x.status === 401 && /de nuevo/.test(x.message)) { $('step-2fa').hidden = true; $('step-login').hidden = false; }
  } finally { setBusy($('twofa-btn'), false); }
});

// Íconos simples en SVG (sin emojis)
function icono(tipo) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const d = tipo === 'admin'
    ? ['M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z', 'M9 12l2 2 4-4']
    : ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c0-4 3.6-6 8-6s8 2 8 6'];
  for (const p of d) { const n = document.createElementNS(ns, 'path'); n.setAttribute('d', p); svg.append(n); }
  return svg;
}

// Cuentas de prueba (sólo en el modo de demostración local): un comprador y un administrador.
(async () => {
  try {
    const { cuentas } = await api('/api/demo/cuentas');
    const list = $('demo-list');
    for (const c of cuentas) {
      list.append(el('button', {
        class: 'rol', type: 'button', 'aria-label': `Entrar como ${c.etiqueta} (${c.email})`,
        onclick: (ev) => {
          $('email').value = c.email; $('password').value = c.password;
          document.querySelectorAll('.rol').forEach((b) => { b.disabled = true; });
          ev.currentTarget.blur();
          $('login-form').requestSubmit();
        },
      },
      el('span', { class: 'icono' }, icono(c.role)),
      el('span', { class: 'nombre', text: c.etiqueta }),
      el('span', { class: 'detalle', text: c.descripcion }),
      el('span', { class: 'cred', text: c.email })));
    }
    $('demo').hidden = !cuentas.length;
  } catch { /* modo demostración desactivado */ }
})();

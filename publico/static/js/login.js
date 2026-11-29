import { api, el, setBusy } from './lib.js';

const $ = (id) => document.getElementById(id);
function showError(box, msg) { box.textContent = msg; box.hidden = false; }

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('login-error'); box.hidden = true;
  const email = $('email').value.trim(); const password = $('password').value;
  if (!email || !password) return showError(box, 'Escribe tu correo y tu contraseña.');
  setBusy($('login-btn'), true, 'Entrando…');
  try {
    const r = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    $('password').value = '';
    if (r.twofa) { $('step-login').hidden = true; $('step-2fa').hidden = false; $('code').focus(); }
    else location.replace('/app');
  } catch (x) { showError(box, x.message); }
  finally { setBusy($('login-btn'), false); }
});

$('twofa-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('twofa-error'); box.hidden = true;
  setBusy($('twofa-btn'), true, 'Verificando…');
  try { await api('/api/auth/2fa', { method: 'POST', body: { code: $('code').value.trim() } }); location.replace('/app'); }
  catch (x) {
    showError(box, x.message);
    if (x.status === 401 && /de nuevo/.test(x.message)) { $('step-2fa').hidden = true; $('step-login').hidden = false; }
  } finally { setBusy($('twofa-btn'), false); }
});

(async () => {
  try {
    const { cuentas } = await api('/api/demo/cuentas');
    const list = $('demo-list');
    for (const c of cuentas) {
      list.append(el('button', {
        class: 'btn', type: 'button',
        onclick: () => { $('email').value = c.email; $('password').value = c.password; $('login-btn').focus(); },
      }, el('span', { class: 'stack', text: '' }, el('b', { text: c.email }), el('span', { class: 'small muted', text: c.descripcion }))));
    }
    $('demo').hidden = false;
  } catch { /* modo demostración desactivado */ }
})();

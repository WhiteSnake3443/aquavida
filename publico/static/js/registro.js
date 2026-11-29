import { api, setBusy } from './lib.js';

const $ = (id) => document.getElementById(id);
$('reg-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('reg-error'); box.hidden = true;
  const show = (m) => { box.textContent = m; box.hidden = false; };
  const name = $('name').value.trim(); const email = $('email').value.trim();
  const password = $('password').value; const password2 = $('password2').value;
  if (!name || !email || !password) return show('Completa todos los campos.');
  if (password.length < 10) return show('La contraseña debe tener al menos 10 caracteres.');
  if (password !== password2) return show('Las contraseñas no coinciden.');
  setBusy($('reg-btn'), true, 'Creando cuenta…');
  try {
    await api('/api/auth/registro', { method: 'POST', body: { name, email, password } });
    location.replace('/app#inicio');
  } catch (x) { show(x.message); }
  finally { setBusy($('reg-btn'), false); }
});

// Formulario de la bóveda. Corre en otro origen: la página de AquaVida no puede leer estos campos.
(function () {
  'use strict';
  var appOrigin = document.querySelector('meta[name="app-origin"]').getAttribute('content');
  var params = new URLSearchParams(location.search);
  var clientSecret = params.get('cs') || '';
  history.replaceState(null, '', location.pathname); // quita el secreto de la barra de direcciones

  var $ = function (id) { return document.getElementById(id); };
  var msg = $('msg');
  function show(text, ok) { msg.textContent = text; msg.className = ok ? 'msg ok' : 'msg'; msg.hidden = false; }

  $('number').addEventListener('input', function (e) {
    var d = e.target.value.replace(/\D/g, '').slice(0, 19);
    e.target.value = d.replace(/(.{4})/g, '$1 ').trim();
  });
  $('exp').addEventListener('input', function (e) {
    var d = e.target.value.replace(/\D/g, '').slice(0, 4);
    e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
  });
  $('cvc').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });

  $('f').addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = true;
    var exp = $('exp').value.split('/');
    var body = {
      client_secret: clientSecret,
      holder: $('holder').value,
      number: $('number').value,
      exp_month: Number(exp[0]),
      exp_year: Number(exp[1]),
      cvc: $('cvc').value,
    };
    if (!body.holder.trim() || !body.number || exp.length !== 2 || !body.cvc) { show('Completa todos los campos.'); return; }
    var btn = $('btn'); btn.disabled = true; btn.textContent = 'Guardando…';
    fetch('/tokenize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) { show(res.d.error || 'No se pudo guardar la tarjeta.'); btn.disabled = false; btn.textContent = 'Guardar tarjeta'; return; }
        $('number').value = ''; $('cvc').value = ''; $('exp').value = '';
        show(res.d.brand + ' •••• ' + res.d.last4 + ' guardada.', true);
        btn.textContent = 'Guardada';
        // Sólo se envía el token, y únicamente al origen de AquaVida.
        window.parent.postMessage({ type: 'aquavida:card-token', token: res.d.token }, appOrigin);
      })
      .catch(function () { show('No hay conexión con la bóveda.'); btn.disabled = false; btn.textContent = 'Guardar tarjeta'; });
  });
})();

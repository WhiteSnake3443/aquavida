import { api, setCsrf, el, clear, money, money0, n0, n1, dateTime, toast, alertBox } from './lib.js';

const main = document.getElementById('main');
const STATE = { disponible: ['ok', 'Disponible'], dispensando: ['neutral', 'Dispensando'], fuera_de_servicio: ['err', 'Fuera de servicio'] };
const kpi = (label, value) => el('div', { class: 'kpi' }, el('span', { text: label }), el('b', { text: value }));
const pct = (v) => `${Math.round(v * 100)} %`;

function levelBar(label, v) {
  // Ancho en CSS válido ("60%"): el texto pct() lleva un espacio ("60 %") y el navegador lo ignoraba (barra vacía).
  const fill = el('i'); fill.style.width = `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
  return el('div', { class: 'stack' }, el('div', { class: 'row between small' }, el('span', { text: label }), el('span', { class: 'num', text: pct(v) })),
    el('div', { class: `bar ${v < 0.2 ? 'warn' : ''}` }, fill));
}

async function action(url, okMsg) {
  try { await api(url, { method: 'POST', body: {} }); toast(okMsg); load(); }
  catch (x) { toast(x.message, 'error'); }
}

async function load() {
  let r;
  try { r = await api('/api/admin/resumen'); } catch (x) { clear(main).append(alertBox('error', x.message)); return; }
  document.getElementById('updated').textContent = `Actualizado ${new Date().toLocaleTimeString('es-DO')}`;
  clear(main);
  main.append(el('section', { class: 'card stack' }, el('h2', { text: 'Resumen' }),
    el('div', { class: 'grid3' },
      kpi('Usos totales', n0(r.totals.usos)), kpi('Litros servidos', `${n1(r.totals.litros)} L`), kpi('Botellas evitadas', n1(r.totals.botellas)),
      kpi('Ventas (saldo)', money0(r.totals.ventas_cents)), kpi('Usos últimas 24 h', n0(r.hoy.usos)), kpi('Litros últimas 24 h', `${n1(r.hoy.litros)} L`))));

  const ds = el('div', { class: 'grid2' });
  for (const d of r.dispensers) {
    const [cls, txt] = STATE[d.state] || ['neutral', d.state];
    ds.append(el('div', { class: 'card stack' },
      el('div', { class: 'row between' }, el('div', {}, el('h3', { text: `${d.id} · ${d.location}` }), el('span', { class: 'small muted', text: `${n0(d.uses)} usos · ${n1(d.ml_total / 1000)} L` })),
        el('span', { class: `pill ${cls}`, text: txt })),
      d.low_alert ? alertBox('warn', 'Nivel bajo en el depósito principal: programar reabastecimiento.') : null,
      levelBar('Depósito principal (25 L)', d.level_main), levelBar('Depósito secundario (8 L)', d.level_sec),
      el('p', { class: 'small muted', text: `Temperatura del agua: ${n1(d.temp)} °C · compresor ${d.compresor ? 'encendido (enfriando)' : 'en reposo'} · objetivo 8 °C` }),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', text: 'Reabastecer', onclick: () => action(`/api/admin/dispensadores/${d.id}/reabastecer`, 'Depósito reabastecido') }),
        el('button', { class: 'btn', type: 'button', text: 'Simular nivel bajo', onclick: () => action(`/api/admin/dispensadores/${d.id}/nivel-bajo`, 'Nivel bajo simulado') }))));
  }
  main.append(el('section', { class: 'stack' }, el('h2', { text: 'Dispensadores' }), ds));

  const ped = el('tbody');
  for (const o of r.pedidos) {
    ped.append(el('tr', {}, el('td', { text: dateTime(o.created_at) }), el('td', { text: o.email }), el('td', { text: o.dispenser_id }),
      el('td', { class: 'n', text: `${o.ml} mL` }), el('td', { class: 'n', text: o.real_ml ? `${o.real_ml} mL` : '–' }),
      el('td', { class: 'n', text: o.error_pct == null ? '–' : `${o.error_pct > 0 ? '+' : ''}${n1(o.error_pct)} %` }),
      el('td', { class: 'n', text: money(o.price_cents) }), el('td', {}, el('span', { class: `pill ${o.status === 'completado' ? 'ok' : o.status === 'reembolsado' ? 'warn' : 'neutral'}`, text: o.status }))));
  }
  main.append(el('section', { class: 'card stack' }, el('h2', { text: 'Pedidos recientes' }),
    el('p', { class: 'small muted', text: 'Error = diferencia entre el volumen pedido y el medido (requisito R-01: máximo 5 %).' }),
    el('div', { class: 'tw' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Fecha', 'Usuario', 'Disp.', 'Pedido', 'Real', 'Error', 'Precio', 'Estado'].map((h, i) => el('th', { class: i >= 3 && i <= 6 ? 'n' : null, text: h })))), ped))));

  const us = el('tbody');
  for (const u of r.usuarios) {
    us.append(el('tr', {}, el('td', { text: u.name }), el('td', { text: u.email }), el('td', { text: u.role }),
      el('td', { class: 'n', text: money(u.balance_cents) }), el('td', { text: u.totp_enabled ? 'Sí' : 'No' }),
      el('td', {}, u.bloqueado
        ? el('button', { class: 'btn', type: 'button', text: 'Desbloquear', onclick: () => action(`/api/admin/usuarios/${u.id}/desbloquear`, 'Cuenta desbloqueada') })
        : el('span', { class: 'pill ok', text: 'Activa' }))));
  }
  main.append(el('section', { class: 'card stack' }, el('h2', { text: 'Usuarios' }),
    el('div', { class: 'tw' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Nombre', 'Correo', 'Rol', 'Saldo', '2FA', 'Estado'].map((h) => el('th', { class: h === 'Saldo' ? 'n' : null, text: h })))), us))));

  const ev = el('tbody');
  for (const e of r.eventos) ev.append(el('tr', {}, el('td', { text: dateTime(e.created_at) }), el('td', { text: e.event }), el('td', { text: e.email || 'sistema' }), el('td', { text: e.detail || '' })));
  main.append(el('section', { class: 'card stack' }, el('h2', { text: 'Registro de seguridad y alertas' }),
    el('div', { class: 'tw' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Fecha', 'Evento', 'Usuario', 'Detalle'].map((h) => el('th', { text: h })))), ev))));
}

(async () => {
  try { const me = await api('/api/me'); setCsrf(me.csrf); } catch { return; }
  load();
  setInterval(load, 5000);
})();

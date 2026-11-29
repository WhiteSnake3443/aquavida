import { api, el, clear, n0, n1, dropIcon } from './lib.js';

const device = document.getElementById('device');
const picker = document.getElementById('picker');
const ECO = [
  'En RD el 91 % del plástico no se recicla. Tu botella reutilizable hace la diferencia.',
  '1 recarga de 500 mL = 1 botella menos en nuestros mares e imbornales.',
  'Cada botella de 500 mL que no se fabrica evita 12 g de plástico PET.',
  'Coloca tu termo sin tocar la boquilla, elige tu volumen y cierra tu envase.',
];
let current = new URLSearchParams(location.search).get('d') || 'AV-01';
let lastKey = '';

function bar(v, warn) {
  const i = el('i'); i.style.width = `${Math.max(0, Math.min(100, v * 100))}%`;
  return el('div', { class: `bar ${warn ? 'warn' : ''}` }, i);
}

function render(d) {
  const key = JSON.stringify([d.state, d.code, d.reserved, d.progress?.ml, Math.round(d.level_main * 100), Math.round(d.level_sec * 100), d.code_expires_in, Math.floor(Date.now() / 6000), Math.round(d.temp * 10), d.compresor, d.mantenimiento, d.llenando, d.aviso?.estado]);
  if (key === lastKey) return;
  lastKey = key;
  clear(device);
  device.append(el('div', { class: 'row between' },
    el('div', { class: 'row' }, dropIcon(), el('div', {}, el('b', { text: `${d.name}` }), el('div', { class: 'small muted', text: d.location }))),
    el('span', { class: `pill ${d.state === 'disponible' ? 'ok' : d.state === 'dispensando' ? 'neutral' : d.state === 'mantenimiento' ? 'warn' : 'err'}`, text: d.state.replace(/_/g, ' ') })));

  if (d.state === 'mantenimiento') {
    // Pantalla de mantenimiento (por ejemplo, el proveedor rellenando el depósito principal)
    const enSitio = d.aviso && d.aviso.estado === 'en_sitio';
    device.append(el('div', { class: 'stack' }, el('h2', { text: 'En mantenimiento' }),
      el('p', { class: 'muted', text: enSitio ? (d.llenando ? `El proveedor está llenando el depósito principal con la manguera: ${Math.round(d.level_main * 100)} %.` : 'Llegó el proveedor de agua: está conectando la manguera.') : d.mantenimiento }),
      el('p', { class: 'muted small', text: 'No se puede comprar mientras dure. La pantalla vuelve sola al terminar.' }),
      ...(enSitio && d.llenando ? [bar(d.level_main)] : [])));
  } else if (d.state === 'dispensando' && d.progress) {
    const f = d.progress.ml / d.progress.target;
    device.append(el('div', { class: 'stack' },
      el('p', { class: 'muted small', text: 'DISPENSANDO' }),
      el('div', { class: 'dispense-big', text: `Faltan ${Math.round((1 - f) * 100)} %` }),
      el('p', { class: 'num', text: `${n0(d.progress.ml)} de ${n0(d.progress.target)} mL · bomba, lámpara UV y electroválvula activas` }),
      bar(f)));
  } else if (d.state === 'fuera_de_servicio') {
    device.append(el('div', { class: 'stack' }, el('h2', { text: 'Fuera de servicio' }), el('p', { class: 'muted', text: 'Nivel bajo en el depósito principal. Reabastecimiento en curso.' })));
  } else if (d.code) {
    const link = el('a', { class: 'btn primary', href: d.link, target: '_blank', rel: 'noopener', text: 'Abrir en la app (simula escanear el QR)' });
    device.append(el('div', { class: 'row' },
      el('img', { src: d.qr, alt: `Código QR del dispensador ${d.id}`, width: 180, height: 180 }),
      el('div', { class: 'stack' },
        el('p', { class: 'muted small', text: d.reserved ? 'Un usuario está eligiendo su volumen…' : 'Escanea el QR con la app AquaVida o escribe este código:' }),
        el('div', { class: 'code', text: d.code }),
        el('p', { class: 'muted small', text: `El código cambia en ${d.code_expires_in} s y sólo sirve una vez.` }),
        el('div', {}, link))));
  }

  const eco = ECO[Math.floor(Date.now() / 6000) % ECO.length];
  device.append(
    el('div', { class: 'grid3' },
      el('div', { class: 'stack' }, el('span', { class: 'small muted', text: `Depósito principal · ${Math.round(d.level_main * 100)} %` }), bar(d.level_main, d.level_main < 0.2)),
      el('div', { class: 'stack' }, el('span', { class: 'small muted', text: `Depósito secundario · ${Math.round(d.level_sec * 100)} %` }), bar(d.level_sec)),
      el('div', { class: 'stack' }, el('span', { class: 'small muted', text: 'Temperatura del agua' }), el('b', { class: 'num', text: `${n1(d.temp)} °C${d.compresor ? ' · enfriando' : ''}` }))),
    ...(d.low_alert && d.state !== 'mantenimiento' ? [el('div', { class: 'alert warn', text: d.aviso?.estado === 'confirmado' ? 'Nivel bajo: el proveedor de agua viene en camino.' : 'Alerta: nivel bajo en el depósito principal. Se avisó al proveedor de agua.' })] : []),
    el('p', { class: 'small' }, el('b', { text: `Comunidad UCE: ${n0(d.comunidad_botellas)} botellas evitadas. ` }), el('span', { class: 'muted', text: eco })));
}

async function tick() {
  try { render(await api(`/api/simulador/dispensadores/${encodeURIComponent(current)}`)); }
  catch (x) { clear(device).append(el('p', { text: x.message })); lastKey = ''; }
}

(async () => {
  try {
    const { dispensadores } = await api('/api/simulador/dispensadores');
    if (!dispensadores.some((d) => d.id === current)) current = dispensadores[0]?.id;
    for (const d of dispensadores) {
      const b = el('button', { class: 'btn', type: 'button', 'aria-pressed': String(d.id === current), text: `${d.id} · ${d.location}` });
      b.addEventListener('click', () => {
        current = d.id; lastKey = '';
        picker.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        history.replaceState(null, '', `?d=${encodeURIComponent(d.id)}`);
        tick();
      });
      picker.append(b);
    }
  } catch { /* se reintenta en tick */ }
  tick();
  setInterval(tick, 700);
})();

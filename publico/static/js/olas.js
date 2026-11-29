/*
  AquaVida · fondo animado de "cintas de agua".
  Dibuja en cada <canvas data-olas> varias cintas translúcidas que ondulan despacio sobre un degradado azul.
  - Los colores salen del CSS (variables --ola-arriba, --ola-medio, --ola-abajo y --ola-cinta en el canvas),
    así el tema claro/oscuro se controla desde la hoja de estilos.
  - Respeta "reducir movimiento" del sistema (en vivo): dibuja un cuadro fijo y no anima.
  - Se pausa si la pestaña está oculta. Script clásico, sin dependencias: lo usan la plataforma y la demo.
*/
(function () {
  'use strict';

  // Cada cinta: altura base (0–1), amplitud, frecuencia, velocidad, grosor, opacidad y desfase.
  const CINTAS = [
    { y: 0.50, amp: 0.060, frec: 1.15, vel: 0.090, grosor: 0.120, alfa: 0.16, fase: 0.0 },
    { y: 0.56, amp: 0.075, frec: 0.85, vel: -0.070, grosor: 0.085, alfa: 0.20, fase: 1.7 },
    { y: 0.62, amp: 0.050, frec: 1.45, vel: 0.120, grosor: 0.060, alfa: 0.24, fase: 3.1 },
    { y: 0.68, amp: 0.085, frec: 0.70, vel: -0.050, grosor: 0.140, alfa: 0.12, fase: 4.4 },
    { y: 0.74, amp: 0.040, frec: 1.90, vel: 0.150, grosor: 0.040, alfa: 0.28, fase: 5.6 },
  ];
  const BURBUJAS = 26;

  function iniciar(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0, raf = 0, col = null;
    const t0 = performance.now();
    const burbujas = Array.from({ length: BURBUJAS }, (_, i) => ({
      x: (i * 0.6180339) % 1, y: (i * 0.3819660) % 1, r: 1 + (i % 4) * 0.8, v: 0.008 + (i % 5) * 0.004,
    }));

    function leerColores() {
      const s = getComputedStyle(cv);
      const v = (n, d) => s.getPropertyValue(n).trim() || d;
      col = { arriba: v('--ola-arriba', '#f0f9ff'), medio: v('--ola-medio', '#7dd3fc'), abajo: v('--ola-abajo', '#0369a1'), cinta: v('--ola-cinta', '255, 255, 255') };
    }
    function medir() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    // Borde superior de una cinta: suma de dos senos (se ve orgánico, como agua).
    function borde(c, x, t) {
      const u = x / Math.max(w, 1) * Math.PI * 2;
      return h * (c.y + c.amp * Math.sin(u * c.frec + t * c.vel * 6 + c.fase) + c.amp * 0.45 * Math.sin(u * c.frec * 2.3 - t * c.vel * 4 + c.fase * 1.3));
    }
    function dibujar(t) {
      const fondo = ctx.createLinearGradient(0, 0, 0, h);
      fondo.addColorStop(0, col.arriba); fondo.addColorStop(0.55, col.medio); fondo.addColorStop(1, col.abajo);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = fondo; ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'screen';
      const paso = Math.max(8, w / 120);
      for (const c of CINTAS) {
        const arriba = [], abajo = [];
        for (let x = -paso; x <= w + paso; x += paso) {
          const y1 = borde(c, x, t);
          const g = h * c.grosor * (0.65 + 0.35 * Math.sin(x / Math.max(w, 1) * Math.PI * 3 + t * c.vel * 5 + c.fase));
          arriba.push([x, y1]); abajo.push([x, y1 + g]);
        }
        const grad = ctx.createLinearGradient(0, h * (c.y - c.amp * 1.5), 0, h * (c.y + c.amp * 1.5 + c.grosor));
        grad.addColorStop(0, `rgba(${col.cinta}, 0)`);
        grad.addColorStop(0.5, `rgba(${col.cinta}, ${c.alfa})`);
        grad.addColorStop(1, `rgba(${col.cinta}, 0)`);
        ctx.beginPath();
        arriba.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        for (let i = abajo.length - 1; i >= 0; i--) ctx.lineTo(abajo[i][0], abajo[i][1]);
        ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
        // Brillo fino en el borde, como la luz sobre el agua
        ctx.beginPath();
        arriba.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = `rgba(${col.cinta}, ${Math.min(0.55, c.alfa * 1.8)})`; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // Burbujas suaves que suben
      for (const b of burbujas) {
        const y = ((b.y - t * b.v) % 1 + 1) % 1;
        const x = b.x + Math.sin(t * 0.6 + b.y * 9) * 0.01;
        ctx.beginPath(); ctx.arc(x * w, (0.35 + y * 0.65) * h, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${col.cinta}, ${0.18 + 0.25 * (1 - y)})`; ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function cuadro(ahora) { dibujar((ahora - t0) / 1000); raf = requestAnimationFrame(cuadro); }
    function actualizar() {
      cancelAnimationFrame(raf); raf = 0;
      if (!w || !h) return;            // canvas oculto (por ejemplo, la pantalla de inicio ya no se ve): no se dibuja
      leerColores();
      if (rm.matches || document.hidden) dibujar(12); // un cuadro fijo, sin movimiento
      else raf = requestAnimationFrame(cuadro);
    }

    medir(); actualizar();
    new ResizeObserver(() => { medir(); actualizar(); }).observe(cv);
    rm.addEventListener('change', actualizar);
    document.addEventListener('visibilitychange', actualizar);
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', actualizar);
  }

  // Arranca cada canvas una sola vez. Las páginas que crean canvases después (por ejemplo la tarjeta de saldo
  // de la app) avisan con el evento «av-olas».
  function arrancar() {
    document.querySelectorAll('canvas[data-olas]:not([data-olas-on])').forEach((cv) => { cv.setAttribute('data-olas-on', ''); iniciar(cv); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
  window.addEventListener('av-olas', arrancar);
})();

/*
  AquaVida · MOTOR DE LA SIMULACIÓN DE USO (sin gráficos)
  -------------------------------------------------------
  Simula hasta 6 horas de uso de un bebedero en el campus, segundo a segundo:

  · Llegadas: proceso de Poisson no homogéneo. La tasa base cambia con la hora del día:
      - picos en los cambios de clase (de :50 a :05 de cada hora) y en el almuerzo (11:45–13:30),
      - más demanda en las horas de calor (12:00–15:00) y según el escenario elegido,
      - a veces llegan en grupos de 2 o 3 compañeros.
  · Cada persona elige 250 mL (25 %), 500 mL (50 %) o 750 mL (25 %).
  · Tiempo de uso: acercarse y escanear el QR (15–30 s) + pago (3–6 s) + llenado a 2 L/min + retirar el envase (3 s).
  · Paciencia: si la fila es larga, algunos no se forman; si esperan más de ~6 min, se van.
  · Depósitos: principal de 25 L y frío de 8 L; la bomba 1 repone el frío a 5 L/min.
  · Nivel bajo (< 20 %): aviso al proveedor por WhatsApp y correo → llega en ~40 min (o ~5 min en «rellenado rápido»)
    → mantenimiento: conecta la manguera (4 min), llena a 30 L/min, desconecta (3 min) → vuelve a vender.
  · Estadísticas: atendidos, se fueron, litros, botellas y plástico evitados, CO₂e, ingresos, espera, energía, etc.

  No depende de Three.js: el modelo 3D lee el estado y los eventos para animar a las personas y al camión.
*/

const VOLS = [{ ml: 250, precio: 5, p: 0.25 }, { ml: 500, precio: 8, p: 0.5 }, { ml: 750, precio: 12, p: 0.25 }];
export const ESCENARIOS = {
  normal: { nombre: 'Día normal de clases', factor: 1 },
  calor: { nombre: 'Día caluroso / de exámenes', factor: 1.4 },
  tranquilo: { nombre: 'Día tranquilo (pocas clases)', factor: 0.6 },
};
const C = {
  mainL: 25, secL: 8, bomba1Lmin: 5, salidaLmin: 2, umbral: 0.20,
  colaMax: 12, paciencia: 6 * 60, colaDesanima: 6,
  respuestaS: 3 * 60, llegadaS: 40 * 60, llegadaRapidaS: 5 * 60,
  conectarS: 4 * 60, mangueraLmin: 30, desconectarS: 3 * 60,
  botellaML: 500, plasticoG: 12, co2G: 82.8,
  energiaBaseW: 16, whPorLitro: 9.6,     // ESP32 + pantalla + sensores; bombeo, UV y enfriamiento por litro
};

// Generador pseudoaleatorio con semilla (mismo resultado si se repite la semilla)
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function horaTexto(seg) {
  const m = Math.floor(seg / 60) % 1440, h = Math.floor(m / 60), mi = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mi).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

export class SimulacionUso {
  constructor(cfg = {}) { this.reiniciar(cfg); }

  reiniciar(cfg = {}) {
    this.cfg = { inicioH: 8, duracionH: 6, escenario: 'normal', rapido: false, semilla: Date.now() % 1e9, ...cfg };
    this.cfg.duracionH = Math.max(1, Math.min(6, this.cfg.duracionH));
    this.r = rng(this.cfg.semilla);
    this.t = 0;                                   // segundos simulados desde el inicio
    this.fin = this.cfg.duracionH * 3600;
    this.main = 1; this.sec = 0.9;
    this.cola = []; this.atendiendo = null; this.seq = 0;
    this.prov = null;                             // { estado: 'enviado'|'en_camino'|'conectando'|'llenando'|'desconectando', hasta }
    this.st = { llegaron: 0, atendidos: 0, seFueronCola: 0, seFueronEspera: 0, seFueronSinAgua: 0, ml: 0, ingresos: 0,
      esperaTotal: 0, esperaMax: 0, colaMax: 0, visitas: 0, sinServicioS: 0, porVol: { 250: 0, 500: 0, 750: 0 } };
    this.serie = [];                              // cada 15 min: { t, atendidos, seFueron, nivel, cola }
    this.bloque = { atendidos: 0, seFueron: 0, colaMax: 0 };
    this.eventos = []; this.oyentes = {};
    this.terminado = false;
    this.evento(`Inicio: ${ESCENARIOS[this.cfg.escenario]?.nombre || ''}, ${this.cfg.duracionH} h desde las ${horaTexto(this.reloj())}`, 'info');
    return this;
  }

  on(tipo, fn) { (this.oyentes[tipo] ||= []).push(fn); return this; }
  emitir(tipo, dato) { for (const fn of this.oyentes[tipo] || []) fn(dato); }
  evento(texto, tipo = 'info') { this.eventos.unshift({ t: this.t, hora: horaTexto(this.reloj()), texto, tipo }); if (this.eventos.length > 80) this.eventos.pop(); this.emitir('evento', this.eventos[0]); }
  reloj() { return this.cfg.inicioH * 3600 + this.t; }   // segundos desde medianoche

  // Personas por hora según la hora del día
  tasa() {
    const s = this.reloj(), h = s / 3600, min = (s / 60) % 60;
    let lam = 20;                                             // base: 20 personas/h
    if (min >= 50 || min < 5) lam *= 3.2;                     // cambio de clase
    if (h >= 11.75 && h < 13.5) lam *= 2.1;                   // almuerzo
    if (h >= 12 && h < 15) lam *= 1.25;                       // calor de la tarde
    if (h < 7.5 || h >= 19) lam *= 0.4;                       // muy temprano o de noche
    return lam * (ESCENARIOS[this.cfg.escenario]?.factor ?? 1);
  }
  get disponible() { return !this.prov || this.prov.estado === 'enviado' || this.prov.estado === 'en_camino'; }
  get aguaML() { return this.main * C.mainL * 1000 + this.sec * C.secL * 1000; }

  adelantarProveedor() {
    if (!this.prov) { this.prov = { estado: 'en_camino', hasta: this.t }; this.evento('Se llamó al proveedor (visita adelantada)', 'proveedor'); }
    else if (this.prov.estado === 'enviado' || this.prov.estado === 'en_camino') this.prov = { estado: 'en_camino', hasta: this.t };
  }

  // Avanza la simulación dt segundos (en pasos de 1 s)
  avanzar(dt) {
    let rest = dt;
    while (rest > 0 && !this.terminado) { const d = Math.min(1, rest); this.paso(d); rest -= d; }
  }

  paso(d) {
    const r = this.r;
    this.t += d;
    // --- llegadas
    if (this.disponible || r() < 0.5) {           // en mantenimiento llegan menos (se ve el aviso de lejos)
      if (r() < this.tasa() / 3600 * d) {
        const grupo = r() < 0.6 ? 1 : r() < 0.75 ? 2 : 3;
        for (let i = 0; i < grupo; i++) this.llega();
      }
    }
    // --- paciencia: los que esperan demasiado se van
    for (const p of [...this.cola]) {
      if (this.t - p.llega > p.paciencia) { this.sale(p, 'espera'); this.st.seFueronEspera++; this.bloque.seFueron++; }
    }
    // --- servicio
    const a = this.atendiendo;
    if (a) {
      a.fase_t += d;
      if (a.fase === 'acercarse' && a.fase_t >= a.tAcercar) { a.fase = 'pagar'; a.fase_t = 0; this.emitir('pagar', a); }
      else if (a.fase === 'pagar' && a.fase_t >= a.tPagar) {
        if (this.aguaML < a.ml + 150 || !this.disponible) { this.sale(a, 'sin_agua'); this.st.seFueronSinAgua++; this.bloque.seFueron++; this.atendiendo = null; }
        else { a.fase = 'llenando'; a.fase_t = 0; a.servido = 0; this.emitir('llenar', a); }
      } else if (a.fase === 'llenando') {
        const ml = Math.min(a.ml - a.servido, C.salidaLmin * 1000 / 60 * d);
        a.servido += ml; this.sec = Math.max(0, this.sec - ml / (C.secL * 1000));
        if (a.servido >= a.ml - 0.01) {
          a.fase = 'retirar'; a.fase_t = 0;
          this.st.atendidos++; this.bloque.atendidos++; this.st.ml += a.ml; this.st.ingresos += a.precio; this.st.porVol[a.ml]++;
          this.emitir('servido', a);
        }
      } else if (a.fase === 'retirar' && a.fase_t >= 3) { this.sale(a, 'listo'); this.atendiendo = null; }
    }
    if (!this.atendiendo && this.cola.length && this.disponible) {
      const p = this.cola.shift(); this.atendiendo = p;
      const espera = this.t - p.llega; this.st.esperaTotal += espera; this.st.esperaMax = Math.max(this.st.esperaMax, espera);
      p.fase = 'acercarse'; p.fase_t = 0; this.emitir('atender', p);
    }
    // --- bomba 1: repone el depósito frío desde el principal
    if (this.sec < 0.9 && this.main > 0) {
      const ml = Math.min(C.bomba1Lmin * 1000 / 60 * d, this.main * C.mainL * 1000, (0.9 - this.sec) * C.secL * 1000);
      this.main -= ml / (C.mainL * 1000); this.sec += ml / (C.secL * 1000);
    }
    // --- proveedor
    this.proveedor(d);
    if (!this.disponible || this.aguaML < 400) this.st.sinServicioS += d;
    // --- series (cada 15 min)
    this.bloque.colaMax = Math.max(this.bloque.colaMax, this.cola.length);
    this.st.colaMax = Math.max(this.st.colaMax, this.cola.length);
    if (Math.floor(this.t / 900) > this.serie.length) {
      this.serie.push({ t: this.t, hora: horaTexto(this.reloj()), ...this.bloque, nivel: this.main });
      this.bloque = { atendidos: 0, seFueron: 0, colaMax: 0 };
    }
    if (this.t >= this.fin) this.terminar();
  }

  llega() {
    const r = this.r, p = { id: ++this.seq, llega: this.t, paciencia: C.paciencia * (0.6 + r() * 0.8) };
    let x = r(); const v = VOLS.find((o) => (x -= o.p) < 0) || VOLS[1];
    p.ml = v.ml; p.precio = v.precio;
    p.tAcercar = 15 + r() * 15; p.tPagar = 3 + r() * 3;
    this.st.llegaron++;
    const fila = this.cola.length + (this.atendiendo ? 1 : 0);
    if (!this.disponible && r() < 0.8) { this.st.seFueronSinAgua++; this.bloque.seFueron++; this.emitir('llega', p); this.sale(p, 'mantenimiento'); return; }
    if (fila >= C.colaMax || (fila >= C.colaDesanima && r() < 0.55)) { this.st.seFueronCola++; this.bloque.seFueron++; this.emitir('llega', p); this.sale(p, 'cola'); return; }
    this.cola.push(p); this.emitir('llega', p);
  }
  sale(p, motivo) {
    const i = this.cola.indexOf(p); if (i >= 0) this.cola.splice(i, 1);
    p.motivo = motivo; p.fase = 'salir'; this.emitir('sale', p);
  }

  proveedor(d) {
    const P = this.prov;
    if (!P) {
      if (this.main < C.umbral) {
        this.prov = { estado: 'enviado', hasta: this.t + C.respuestaS, nivel: this.main };
        this.evento(`Nivel bajo (${Math.round(this.main * 100)} %): el ESP32 avisó al servidor y se le escribió al proveedor`, 'alerta');
        this.emitir('aviso', this.prov);
      }
      return;
    }
    if (this.t < P.hasta) {
      if (P.estado === 'llenando') this.main = Math.min(1, this.main + C.mangueraLmin * 1000 / 60 * d / (C.mainL * 1000));
      return;
    }
    if (P.estado === 'enviado') {
      P.estado = 'en_camino'; P.hasta = this.t + (this.cfg.rapido ? C.llegadaRapidaS : C.llegadaS);
      this.evento(`El proveedor confirmó: llega en ~${this.cfg.rapido ? 5 : 40} min`, 'proveedor');
    } else if (P.estado === 'en_camino') {
      P.estado = 'conectando'; P.hasta = this.t + C.conectarS; this.st.visitas++;
      this.evento('Llegó el camión del proveedor: dispensador en mantenimiento', 'proveedor');
      // los de la fila esperan un poco o se van
      for (const p of [...this.cola]) if (this.r() < 0.7) { this.sale(p, 'mantenimiento'); this.st.seFueronSinAgua++; this.bloque.seFueron++; }
      this.emitir('proveedorLlega', P);
    } else if (P.estado === 'conectando') {
      const faltaL = (1 - this.main) * C.mainL;
      P.estado = 'llenando'; P.hasta = this.t + Math.max(10, faltaL / C.mangueraLmin * 60);
      this.evento(`Manguera conectada: llenando ${faltaL.toFixed(1)} L a ${C.mangueraLmin} L/min`, 'proveedor');
      this.emitir('llenando', P);
    } else if (P.estado === 'llenando') {
      this.main = 1; P.estado = 'desconectando'; P.hasta = this.t + C.desconectarS;
      this.evento('Depósito lleno: el repartidor desconecta la manguera', 'proveedor');
    } else if (P.estado === 'desconectando') {
      this.prov = null; this.evento('Fin del mantenimiento: el bebedero vuelve a vender', 'ok');
      this.emitir('proveedorSale', null);
    }
  }

  terminar() {
    if (this.terminado) return; this.terminado = true;
    if (this.bloque.atendidos || this.bloque.seFueron) this.serie.push({ t: this.t, hora: horaTexto(this.reloj()), ...this.bloque, nivel: this.main });
    const n = this.st.atendidos, b = Math.round(this.botellas);
    this.evento(`Fin de la simulación: ${n} persona${n === 1 ? '' : 's'} atendida${n === 1 ? '' : 's'} y ${b} botella${b === 1 ? '' : 's'} evitada${b === 1 ? '' : 's'}`, 'ok');
    this.emitir('fin', this.resumen());
  }

  get botellas() { return this.st.ml / C.botellaML; }
  resumen() {
    const s = this.st, horas = Math.max(this.t, 1) / 3600, L = s.ml / 1000;
    const seFueron = s.seFueronCola + s.seFueronEspera + s.seFueronSinAgua;
    return {
      hora: horaTexto(this.reloj()), progreso: Math.min(1, this.t / this.fin), horas,
      llegaron: s.llegaron, atendidos: s.atendidos, seFueron, seFueronCola: s.seFueronCola, seFueronEspera: s.seFueronEspera, seFueronSinAgua: s.seFueronSinAgua,
      litros: L, botellas: this.botellas, plasticoG: this.botellas * C.plasticoG, co2Kg: this.botellas * C.co2G / 1000,
      ingresos: s.ingresos, esperaProm: s.atendidos ? s.esperaTotal / s.atendidos : 0, esperaMax: s.esperaMax, colaMax: s.colaMax,
      visitas: s.visitas, sinServicioMin: s.sinServicioS / 60, porVol: { ...s.porVol },
      energiaKWh: (C.energiaBaseW * horas + C.whPorLitro * L) / 1000,
      atendidosHora: s.atendidos / horas, nivel: this.main, nivelFrio: this.sec, cola: this.cola.length,
      proveedor: this.prov ? this.prov.estado : null, proveedorEn: this.prov ? Math.max(0, this.prov.hasta - this.t) : 0,
      mantenimiento: !this.disponible,
    };
  }
}
export const CONSTANTES = C;

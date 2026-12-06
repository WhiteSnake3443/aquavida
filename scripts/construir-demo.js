'use strict';
/*
  Construye la demo para compartir: un solo archivo HTML que funciona sin internet.
  Incluye la app del celular, la pantalla del dispensador y el modelo 3D (con Three.js incrustado).

  Uso:  npm run demo
  Toma: demo/plantilla.html + publico/modelo-3d.html + publico/static/3d/* + Three.js de node_modules
  Crea: demo/aquavida-demo.html            (archivo para enviar por WhatsApp/correo)
        demo/aquavida-demo-artifact.html   (versión para publicar como enlace en claude.ai)
*/
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const DEMO = path.join(ROOT, 'demo');
const PUB = path.join(ROOT, 'publico');
const NM = path.join(ROOT, 'node_modules');

// El navegador convierte CRLF en LF antes de calcular los hashes de la CSP: se normaliza igual aquí.
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n?/g, '\n');
const sha = (txt) => `'sha256-${crypto.createHash('sha256').update(txt, 'utf8').digest('base64')}'`;
const noClose = (name, txt) => { if (/<\/(script|style)/i.test(txt)) throw new Error(`${name} contiene una etiqueta de cierre`); return txt; };

// ---- Página del modelo 3D (va dentro de un iframe aislado, en modo puente) ----
const m3dBody = read(path.join(PUB, 'modelo-3d.html')).match(/<body>([\s\S]*?)<\/body>/)[1].trim();
const m3dCss = noClose('modelo.css', read(path.join(PUB, 'static', '3d', 'modelo.css')).replace(/@font-face\s*\{[^}]*\}\s*/g, ''));
// El modelo importa el motor de la simulación de uso; en la demo (un solo archivo) se incrusta en su lugar.
const motorUso = read(path.join(PUB, 'static', '3d', 'simulacion-uso.js')).replace(/^export\s+/gm, '');
const importUso = /^import\s*\{[^}]*\}\s*from\s*'\.\/simulacion-uso\.js';[^\n]*\n/m;
let modeloSrc = read(path.join(PUB, 'static', '3d', 'modelo.js'));
if (!importUso.test(modeloSrc)) throw new Error('modelo.js no importa simulacion-uso.js como se esperaba');
modeloSrc = modeloSrc.replace(importUso, () => `/* ---- simulacion-uso.js (incrustado) ---- */\n${motorUso}\n/* ---- fin del motor ---- */\n`);
const modelo = noClose('modelo.js', modeloSrc);
const three = noClose('three.min.js', read(path.join(NM, 'three', 'build', 'three.min.js')));
let orbit = read(path.join(NM, 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'));
orbit = orbit.replace(/import\s*\{([\s\S]*?)\}\s*from\s*'three';/, 'const {$1} = window.THREE;')
  .replace(/export\s*\{\s*OrbitControls\s*\};?/, 'window.OrbitControls = OrbitControls;');
if (/^\s*(import|export)\s/m.test(orbit)) throw new Error('OrbitControls todavía tiene import/export');
orbit = noClose('OrbitControls', `(function () {\n${orbit}\n})();`);
const m3dDoc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="av-bridge" content="1"><title>Modelo 3D AquaVida</title><style>${m3dCss}</style></head><body>${m3dBody}<script>${three}</script><script>${orbit}</script><script type="module">${modelo}</script></body></html>`;

// ---- Página principal ----
// Se reutilizan los mismos archivos de la plataforma: el fondo animado (olas.js) y la hoja del inicio de sesión (login.css).
const olas = noClose('olas.js', read(path.join(PUB, 'static', 'js', 'olas.js')));
const loginCss = noClose('login.css', read(path.join(PUB, 'static', 'css', 'login.css')));
const panelCss = noClose('panel.css', read(path.join(PUB, 'static', 'css', 'panel.css')));
let page = read(path.join(DEMO, 'plantilla.html'));
page = page.replace('<style>__LOGIN_CSS__</style>', () => `<style>${loginCss}</style>`)
  .replace('<style>__PANEL_CSS__</style>', () => `<style>${panelCss}</style>`)
  .replace('<script>__OLAS__</script>', () => `<script>${olas}</script>`)
  .replace('__M3D__', () => Buffer.from(m3dDoc, 'utf8').toString('base64'));
// Hash de CADA bloque <script> y <style> en línea de la página (la CSP sólo permite esos)
const inlineScripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const inlineStyles = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
const csp = [
  "default-src 'none'",
  `script-src ${[...inlineScripts, three, orbit, modelo].map(sha).join(' ')}`,
  `style-src ${[...inlineStyles, m3dCss].map(sha).join(' ')}`,
  'img-src data:', "connect-src 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ');
page = page.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/, `<meta http-equiv="Content-Security-Policy" content="${csp}">`);
fs.writeFileSync(path.join(DEMO, 'aquavida-demo.html'), page);

// ---- Versión para publicar como enlace (claude.ai agrega su propio <head>; el tema sigue al visitante) ----
let style = inlineStyles.join('\n');
const dark = style.match(/@media \(prefers-color-scheme: dark\) \{ :root \{([\s\S]*?)\} \}/);
if (dark) style = style.replace(dark[0], () => `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {${dark[1]}} }\n:root[data-theme="dark"] {${dark[1]}}\n:root[data-theme="light"] { color-scheme: light; }`);
const body = page.match(/<body>([\s\S]*?)<\/body>/)[1].trim();
fs.writeFileSync(path.join(DEMO, 'aquavida-demo-artifact.html'),
  `<title>AquaVida Demo</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>${style}</style>\n${body}\n`);

console.log(`Demo lista: demo/aquavida-demo.html (${(page.length / 1024 / 1024).toFixed(2)} MB) y demo/aquavida-demo-artifact.html`);

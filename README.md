# AquaVida · Plataforma web (modo de prueba)

Plataforma para usar los dispensadores AquaVida: el usuario inicia sesión, guarda una tarjeta de forma segura,
recarga saldo virtual, vincula el dispensador con el código QR y paga el agua. Incluye un **dispensador virtual**
para simular todo sin el hardware y un **procesador de pagos simulado** que sólo acepta tarjetas de prueba.

## Pruébala sin instalar nada

**https://whitesnake3443.github.io/aquavida/**: versión de demostración en una sola página (app, dispensador simulado y
modelo 3D), funciona en el navegador sin servidor. Los datos se guardan sólo en tu navegador y las tarjetas son de prueba.

Para la plataforma completa (servidor, bóveda de pagos, panel de administración), sigue los pasos de abajo.

## Cómo correrla

Requisitos: [Node.js](https://nodejs.org) 22.13 o más reciente (probado con Node 24).

```bash
npm install
npm start
```

Abre:

| Página | Dirección |
|---|---|
| App del usuario | http://localhost:3000 |
| Simulador del dispensador (pantalla del ESP32) | http://localhost:3000/simulador |
| Modelo 3D conectado (en vivo) | http://localhost:3000/modelo-3d?modo=vivo |
| Panel de administración (cuenta admin) | http://localhost:3000/admin |

Las cuentas y tarjetas de prueba están en [CUENTAS-DE-PRUEBA.md](CUENTAS-DE-PRUEBA.md).

**Primero se inicia sesión.** La app, el simulador y el modelo 3D piden entrar antes; después de entrar se vuelve a la
página que se pidió. La pantalla de inicio muestra sólo 2 cuentas de prueba: **Comprador** (va a la app) y
**Administrador** (va al panel). Diseño hecho con la skill UI UX Pro Max: blanco y azul, minimalista, con un fondo de
cintas de agua animadas (`publico/static/js/olas.js`, se detiene con "reducir movimiento") y estilos propios en
`publico/static/css/login.css`. La demo para compartir usa esos mismos dos archivos.

### Demostración rápida

1. Entra como **Comprador** (botón en la pantalla de inicio de sesión) y abre el **simulador** en otra pestaña.
2. En el simulador toca **Abrir en la app** (simula escanear el QR) o escribe el código en **Dispensar**.
4. Elige 250, 500 o 750 mL y paga: el simulador muestra el agua saliendo y cómo bajan los niveles.
5. En **Recargar** añade saldo con la tarjeta guardada; en **Tarjetas** agrega otra con un número de prueba.

### Modelo 3D conectado

`/modelo-3d` es el modelo animado del prototipo servido por la plataforma.

**Modo presentación:** los números 1–10 de arriba se pueden tocar. Al tocar uno, el ciclo se reproduce hasta ese paso y
se congela ahí para explicarlo con calma; luego se toca el siguiente número (o **Siguiente ›**, o la flecha → del teclado).
Tocar un paso anterior reinicia el ciclo y llega rápido hasta él. **Seguir solo** termina el ciclo automáticamente y
**Salir** lo detiene.

Tiene dos modos:

- **Demostración**: el ciclo animado completo, sin tocar la plataforma (igual que la versión publicada).
- **En vivo (plataforma)**: lee el dispensador virtual cada medio segundo. La pantalla 3D muestra el QR y el código reales;
  cuando alguien compra desde la app (cualquier usuario), el modelo anima esa venta real: bombas, lámpara UV, sensor de flujo,
  botella llenándose, niveles y registro. Con una sesión abierta en la app, los botones 250/500/750 mL del modelo
  **compran de verdad** con el saldo de prueba de esa cuenta. El celular 3D sólo aparece en las compras hechas desde el
  propio modelo, para no mostrar datos de otros usuarios.

Three.js (0.160) y la fuente Baloo 2 se sirven desde `node_modules`, sin CDN externo, así el modelo funciona con la misma CSP estricta.

**Sistema de enfriamiento (v2):** el modelo incluye compresor hermético (1/6 HP), condensador aleteado con ventilador,
depósito de refrigerante con manómetro y filtro secador, válvula de expansión termostática, serpentín evaporador externo
alrededor del depósito secundario, tuberías de cobre y relé SSR para el compresor de 110 V. AquaVida vende agua **fría**
(no hay calentador): el termostato (sonda DS18B20 → ESP32 → relé) enfría el agua y la mantiene en 8 °C (enciende a 9.5 °C,
apaga a 8 °C) y tiene un corte anticongelante a 2 °C para que nunca se congele; lo simula el dispensador virtual de la plataforma (y el de la demo), así que el modelo 3D,
el simulador y el panel de administración muestran la misma temperatura y el estado del compresor.

### Proveedor de agua: plan semanal, aviso por nivel bajo, visita y mantenimiento

- **Plan semanal**: el proveedor pasa a rellenar **lunes, miércoles y viernes a las 7:00 a. m.** (`REFILL_PLAN` en
  `src/config.js`). El panel de administración muestra los días y la próxima visita.
- **Aviso por nivel bajo** (si se vacía antes): el depósito principal baja del **20 %** → el sensor lo mide → el ESP32 lo
  reporta (telemetría firmada) → el servidor le escribe al proveedor por **WhatsApp y correo** (simulados,
  `src/proveedor.js`) → el proveedor confirma y **llega en ~40 minutos** (tiempo real).
- **«Adelantar llegada»** (o «Llamar al proveedor ya»): para no esperar los 40 minutos en una presentación.
- **Visita**: al llegar, el dispensador entra en **modo mantenimiento** (no vende y la pantalla lo avisa), el repartidor
  conecta la manguera en la **toma de llenado** (pieza propuesta, sin costo en el presupuesto) y llena a 30 L/min; cuando
  el sensor marca lleno, la visita se cierra y vuelve a vender.
- **Modelo 3D**: llega un camión cisterna «Agua Clara», baja el repartidor (gorra y chaleco reflectivo), camina con la
  manguera, la conecta a la toma, el agua viaja por la manguera mientras sube el nivel, y luego se va.
- **Modo mantenimiento** manual (botón en el panel de administración, en el modelo 3D y en la demo): el cliente lo ve en
  la app («Dispensadores» → En mantenimiento) y en la pantalla del dispensador, y no puede comprar hasta terminar.

- **Panel de administración**: tarjeta «Aviso al proveedor» con el diagrama animado sensor → ESP32 → servidor →
  proveedor, los pasos con su hora, la cuenta regresiva de llegada y el chat con el mensaje que recibe el proveedor.
- **Modelo 3D**: el paquete viaja del ESP32 al servidor y al cartel «Proveedor», y la respuesta vuelve en verde.
- **Siempre conectado**: «Nivel bajo» y «Reabastecer» del modelo 3D (en cualquier modo) cambian el dispensador de la
  plataforma, así el panel de administración, el simulador y el modelo muestran lo mismo. En la demo para compartir pasa
  igual entre el modelo 3D y el panel del administrador.

Los paneles del usuario y del administrador usan `publico/static/css/panel.css` (estilo hecho con UI UX Pro Max:
blanco y azul, medidores de depósito con la línea del umbral, números animados y datos marcados «en vivo»).

### Simulación de uso (pestaña «Simulación de uso» del modelo 3D)

Simula hasta **6 horas** de un día en el campus con estudiantes animados que llegan, hacen fila en la plaza, llenan
su botella en la boquilla y se van. El motor está aparte, sin gráficos, en `publico/static/3d/simulacion-uso.js`:

- **Llegadas realistas**: proceso de Poisson con picos en los cambios de clase (:50 a :05), en el almuerzo (11:45–1:30)
  y en las horas de calor; a veces llegan en grupos. Escenarios: día normal, caluroso/de exámenes y tranquilo.
- **Uso**: 250 / 500 / 750 mL (25 / 50 / 25 %), escanear y pagar, llenado a 2 L/min; si la fila es larga algunos no se
  forman y si esperan más de ~6 min se van.
- **Agua**: depósito principal de 25 L y frío de 8 L. Bajo el 20 % se avisa al proveedor; su camión llega (40 min, o
  5 min con «Rellenado rápido») y se ve la misma animación: repartidor, manguera y llenado, con el bebedero en mantenimiento.
- **Velocidad**: ×10, ×60, ×300 o **Rápido ×900** (6 h en ~24 s). «Adelantar proveedor» para no esperar.
- **Resultados**: botellas y plástico evitados, CO₂e, personas atendidas y que se fueron, espera, fila máxima, visitas del
  proveedor, tiempo sin servicio, ingresos y energía; gráfico cada 15 min, registro de lo que pasó y una conclusión
  con recomendaciones. La pantalla del dispensador muestra «Hoy en este bebedero: N botellas evitadas».

**Campus y cámara**: el fondo es un campus estilizado inspirado en la UCE (Rectoría con base terracota y franja blanca,
banderas, palmas, setos, plaza y carril de servicio). La cámara acerca hacia el puntero, se desplaza con clic derecho,
Shift o las flechas, enfoca con doble clic y tiene vistas rápidas (Frente, Lado, Atrás, Arriba, Campus).

### Demo para compartir

`npm run demo` genera `demo/aquavida-demo.html` (un solo archivo, funciona sin internet) y `demo/aquavida-demo-artifact.html`
(para publicarlo como enlace) a partir de `demo/plantilla.html` y del modelo 3D actual. La página de GitHub Pages es
`docs/index.html`: después de `npm run demo`, cópiale encima `demo/aquavida-demo.html`.

### Otros comandos

| Comando | Qué hace |
|---|---|
| `npm run probar` | Ejecuta 67 pruebas automáticas de funcionamiento y seguridad (con el servidor encendido) |
| `npm run seguridad` | Prueba de ciberseguridad: 54 ataques simulados (cabeceras, sesiones, CSRF, acceso, pagos, bóveda, demo). Guarda `seguridad-resultados.json`. Después usa `npm run reiniciar` |
| `npm run reiniciar` | Borra los datos de prueba; al hacer `npm start` se crean de nuevo |

Variables opcionales: `PORT` (3000), `VAULT_PORT` (4100), `SIM_VELOCIDAD` (1 = 2 L/min reales; 4 = cuatro veces más rápido),
`DEMO_MODE=0` (oculta las cuentas de prueba en el inicio de sesión).

## Arquitectura

```
Navegador ──HTTPS──> Plataforma AquaVida (3000) ──llave secreta──> Bóveda de pagos (4100)
   │                     │   SQLite: usuarios, saldo, pedidos,          SQLite propia: tokens y
   │                     │   tokens de tarjeta, auditoría               números de tarjeta cifrados
   └── iframe ──────────────────────────────────────────────────────> Formulario de tarjeta
                         │
                         └──mensajes firmados (HMAC)──> Dispensador (ESP32 o dispensador virtual)
```

* `src/app.js`: rutas de la plataforma. `src/sessions.js`: sesiones, CSRF y permisos. `src/security.js`: contraseñas, cifrado, 2FA.
* `src/vault.js`: procesador de pagos simulado. `src/dispensers.js` y `src/virtual-device.js`: dispensadores y su protocolo.
* `publico/`: páginas y scripts del navegador. `boveda-publica/`: formulario aislado de la tarjeta.

## Medidas de seguridad

**Cuentas y sesiones**
- Contraseñas con scrypt (N=2¹⁷, r=8, p=1), los parámetros mínimos de OWASP. Nunca se guardan en texto.
- Mínimo 10 caracteres, bloqueo de contraseñas comunes y de contraseñas que contienen el correo.
- Bloqueo de la cuenta por 15 min tras 5 intentos fallidos, más límite de intentos por conexión.
- Mismo mensaje y mismo tiempo de respuesta si el correo no existe (no se puede averiguar quién está registrado).
- Verificación en dos pasos opcional (TOTP, compatible con Google/Microsoft Authenticator), con el secreto cifrado y protección contra reutilizar un código.
- Sesión del lado del servidor: cookie `HttpOnly`, `SameSite=Strict` (y `Secure` en producción); en la base sólo se guarda el hash del identificador.
- Cierre por 30 min de inactividad y a las 8 h como máximo; nueva sesión en cada inicio (evita fijación de sesión).
- Para agregar tarjetas, recargar o activar 2FA se vuelve a pedir la contraseña si pasaron más de 10 min.
- Cambiar la contraseña cierra las demás sesiones; el usuario ve sus sesiones activas y su actividad reciente.

**Pagos y tarjetas**
- El número de la tarjeta y el CVC se escriben en un iframe servido por la bóveda, que corre en **otro origen**: la página de AquaVida no puede leerlos.
- La plataforma sólo guarda un token, la marca, los últimos 4 dígitos y el vencimiento. El CVC no se guarda en ningún lado.
- Cada formulario de tarjeta es de un solo uso, vence en 15 min y queda atado al usuario que lo abrió.
- La bóveda cifra los números con AES-256-GCM y su API interna exige una llave secreta que el navegador nunca ve.
- Modo de prueba: sólo se aceptan las tarjetas de prueba documentadas; cualquier tarjeta real se rechaza.
- Recargas y compras con clave de idempotencia: reintentar una petición nunca cobra dos veces.
- Montos en centavos (enteros), límites por recarga (RD$50–2,000) y por día (RD$5,000); el saldo nunca puede quedar negativo (restricción en la base de datos).
- Cobros y movimientos en transacciones atómicas, con libro contable de cada movimiento.

**Dispensadores**
- Código de vinculación de 6 caracteres, aleatorio, de un solo uso, que cambia cada 2 min y queda reservado al usuario que lo escribió.
- La autorización para dispensar va firmada con HMAC-SHA256, con un nonce de un solo uso y vencimiento de 60 s.
- Los reportes del dispensador (progreso, fin, nivel, temperatura) también van firmados y numerados (se descartan repetidos).
- Si el dispensador rechaza la orden o el sistema se reinicia a mitad de una dispensación, el saldo se devuelve automáticamente.
- La pantalla pública del simulador no muestra datos de ningún usuario.

**Aplicación web**
- Política de seguridad de contenido (CSP) estricta: sólo scripts y estilos propios, sin código en línea; ningún recurso externo.
- No se puede incrustar la app en otro sitio (anti-clickjacking); `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`.
- Protección CSRF doble: token por sesión en cada petición + verificación del origen.
- Sólo se aceptan peticiones JSON de hasta 10 KB; las consultas a la base usan parámetros (sin inyección SQL).
- Todo el texto se muestra con `textContent` (sin `innerHTML`), lo que evita XSS.
- Protección contra DNS rebinding (sólo se acepta el host esperado) y el servidor sólo escucha en la propia computadora.
- Límites de peticiones por conexión y por usuario en todas las rutas sensibles.
- Registro de auditoría de inicios de sesión, fallos, tarjetas, recargas, compras y alertas de nivel bajo.
- Dependencias fijadas a versiones exactas; `npm audit` sin vulnerabilidades al momento de crearla.

## Antes de usarla con dinero real

Esta versión es un prototipo de prueba. Para pasar a producción hace falta:

1. **Pasarela certificada PCI DSS** (por ejemplo AZUL o CardNet) en lugar de la bóveda simulada, usando sus campos alojados o su página de pago. AquaVida debe seguir sin ver ni guardar números de tarjeta.
2. **HTTPS** con un certificado válido y `NODE_ENV=production` (activa cookies `Secure`, HSTS y oculta las cuentas de prueba).
3. **Secretos fuera del disco**: mover `data/secrets.json` a variables de entorno o a un gestor de secretos.
4. **Verificación de correo y recuperación de contraseña**, que requieren un servicio de correo.
5. **Firmware del ESP32** que implemente el mismo protocolo firmado (ver `src/virtual-device.js`), conectado por TLS, con su secreto guardado en la memoria cifrada del chip.
6. Un almacén compartido (por ejemplo Redis) para los límites de peticiones si hay más de un servidor.
7. Una prueba de penetración independiente (requisito R-05 de la planificación).

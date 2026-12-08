import { SimulacionUso, horaTexto } from './simulacion-uso.js'; // motor de la simulación de uso (sin gráficos)
/* ==========================================================================
   CONTENIDO EDITABLE
   Todos los textos, precios, consumos y datos del prototipo están aquí.
   Cambia un valor, guarda y recarga la página: el modelo, la pantalla y
   los paneles se actualizan solos.
   ========================================================================== */
const CONFIG = {
  proyecto: {
    nombre: 'AquaVida',
    subtitulo: 'Prototipo funcional a escala · Grupo #5 · Proyecto Integrador I · UCE',
    dispensador: 'AV-01 · Edificio I',
  },

  // Opciones de volumen en la pantalla (mL) y su precio en saldo virtual (RD$)
  volumenes: [
    { ml: 250, precio: 5 },
    { ml: 500, precio: 8 },
    { ml: 750, precio: 12 },
  ],
  botellaRefML: 500,   // 1 botella plástica de referencia = 500 mL
  gramosPET: 12,       // peso promedio de una botella PET de 500 mL (g)
  co2PorBotella: 82.8, // g CO2e por botella (Planificación, sección 6.1)

  hidraulica: {
    depositoPrincipalL: 25,
    depositoSecundarioL: 8,
    caudalSalidaLmin: 2.0,   // bomba secundaria
    caudalBomba1Lmin: 5.0,   // bomba principal (transferencia)
    pulsosPorLitro: 450,     // YF-S201 (≈ 7.5 × Q)
    nivelInicialPrincipal: 0.62,
    nivelInicialSecundario: 0.9,
    umbralNivelBajo: 0.20,   // alerta por debajo del 20 %
    errorMaxSimulado: 0.015, // ±1.5 % de error de medición en la simulación
  },

  usuario: { nombre: 'Estudiante UCE', saldoInicial: 150, botellasSemestre: 23, insignia: 'Eco-Héroe UCE', metaInsignia: 50 },

  // Contador inicial de la comunidad (ejemplo de la Planificación, sección 7.3)
  comunidad: { litros: 3420, botellas: 6840 },

  // Mensajes de educación ambiental que rotan en la pantalla (estilo anuncio)
  mensajesEco: [
    { tag: '¿Sabías que?', dato: '91 %', texto: 'del plástico en República Dominicana no se recicla. Tu botella reutilizable hace la diferencia.' },
    { tag: 'Tu impacto', dato: '1 = 1', texto: '1 recarga de 500 mL = 1 botella menos en nuestros mares e imbornales.' },
    { tag: 'Reutiliza', dato: '12 g', texto: 'de plástico PET pesa cada botella de 500 mL que hoy no termina en la basura.' },
    { tag: 'Campus UCE', dato: '79.4 %', texto: 'de los estudiantes encuestados compra al menos una botella de agua al día.' },
    { tag: 'Clima', dato: '82.8 g', texto: 'de CO₂e se evitan por cada botella plástica que no se fabrica ni se transporta.' },
    { tag: 'Higiene', dato: '3 pasos', texto: 'Coloca tu termo sin tocar la boquilla, elige tu volumen y cierra tu envase.' },
    { tag: 'ODS 12 · Meta 12.5', dato: 'Reduce', texto: 'Prevenir, reducir, reciclar y reutilizar: así bajamos los desechos del campus.' },
  ],

  pantalla: {
    botonInicio: 'Toca para comenzar',
    comunidadTitulo: 'IMPACTO COMUNIDAD UCE',
    qrTitulo: 'Escanea para comenzar',
    qrPasos: ['Abre la app AquaVida', 'Escanea este código', 'Elige tu volumen aquí'],
    sesionOk: 'Sesión iniciada',
    seleccionTitulo: '¿Cuánta agua quieres?',
    seleccionHint: 'Toca una opción',
    validando: 'Validando operación…',
    checks: ['Saldo virtual suficiente', 'Pago registrado en el servidor', 'Autorización enviada al ESP32'],
    autorizado: 'Autorizado · ESP32 listo',
    colocar: 'Coloca tu envase bajo la boquilla',
    colocarSub: 'Sin tocar la boquilla con el borde del envase',
    preparando: 'Preparando tu agua…',
    preparandoSub: 'La bomba principal repone el depósito secundario',
    dispensando: 'DISPENSANDO',
    faltan: 'Faltan',
    economizando: 'Estás economizando',
    listo: '¡Listo!',
    economizaste: 'Economizaste',
    gracias: 'Gracias por reutilizar tu envase',
    nivelBajo: 'Nivel bajo',
    nivelBajoSub: 'aviso enviado',
    fueraServicio: 'Fuera de servicio',
    fueraServicioSub: 'Reabastecimiento en curso. Vuelve en unos minutos.',
  },

  app: {
    escanear: 'Escanear QR',
    apunta: 'Apunta al código del dispensador',
    conectado: 'Conectado a',
    eligeEnPantalla: 'Elige tu volumen en la pantalla del dispensador',
    confirmar: 'Confirmar compra',
    pagar: 'Pagar con saldo',
    aprobado: 'Pago aprobado',
    pruebaNota: 'Saldo virtual de prueba · sin dinero real',
    dispensando: 'Dispensando…',
    gracias: '¡Gracias por recargar en AquaVida!',
  },

  // Explicación de cada paso del flujo (la línea de tiempo usa estos títulos)
  pasos: [
    { titulo: 'Usuario accede a AquaVida', detalle: 'El usuario toca la pantalla táctil. Mientras nadie la usa, muestra mensajes de educación ambiental y el contador de botellas evitadas.' },
    { titulo: 'Escanea el QR / inicia sesión', detalle: 'La pantalla del ESP32 muestra un QR de sesión. El usuario lo escanea con la app/PWA AquaVida y el servidor vincula su cuenta con este dispensador.' },
    { titulo: 'Selecciona el volumen', detalle: 'En la pantalla táctil elige 250, 500 o 750 mL. Cada opción muestra su precio en saldo virtual y a cuántas botellitas equivale.' },
    { titulo: 'El sistema valida la operación', detalle: 'La app confirma el pago con saldo virtual de prueba. El servidor verifica el saldo y registra la transacción.' },
    { titulo: 'ESP32 recibe autorización', detalle: 'El servidor envía la autorización al ESP32-S3 por Wi‑Fi. La pantalla pide colocar el envase bajo la boquilla.' },
    { titulo: 'Activa bomba + electroválvula', detalle: 'El ESP32 activa los relés; nunca alimenta las cargas directamente. La bomba principal repone el depósito secundario y luego se encienden la lámpara UV, la bomba secundaria y la electroválvula.' },
    { titulo: 'El sensor de flujo mide el agua', detalle: 'El agua pasa por la cámara UV‑C y por el sensor YF‑S201. El ESP32 cuenta los pulsos (≈450 por litro) y actualiza el porcentaje en pantalla.' },
    { titulo: 'Al alcanzar el volumen seleccionado', detalle: 'Cuando el conteo de pulsos llega al volumen elegido, el ESP32 prepara el corte.' },
    { titulo: 'ESP32 detiene la dispensación', detalle: 'El ESP32 apaga los relés: la electroválvula normalmente cerrada se cierra y se apagan la bomba secundaria y la lámpara UV. No queda agua saliendo.' },
    { titulo: 'Se registra la operación', detalle: 'Se guardan volumen, número de usos, nivel, temperatura y botellas evitadas; los datos viajan por Wi‑Fi al servidor y se suman al contador de la comunidad.' },
  ],

  // Piezas del prototipo: textos que aparecen al hacer clic en cada una
  piezas: [
    { id: 'estructura', corto: 'Estructura', nombre: 'Estructura desmontable', cat: 'Estructura', costo: 1300, estado: 'Estimado',
      que: 'Marco de perfiles de aluminio con tres niveles: base, nivel medio y nivel superior. Se arma con tornillos y escuadras, así que se desmonta para transporte y mantenimiento. Los paneles de acrílico dejan ver el funcionamiento durante la demostración.',
      specs: ['Dimensiones aprox.: 56 × 40 × 120 cm (ancho × fondo × alto)', 'Perfiles de aluminio 20×20 mm y paneles de acrílico de 3 mm', 'Acceso frontal y lateral para mantenimiento'],
      anim: 'Activa «Vista explosionada» para separar cada módulo.' },
    { id: 'tanque1', corto: 'Depósito principal 25 L', nombre: 'Depósito principal (25 L)', cat: 'Hidráulico', costo: 900, estado: 'Estimado',
      que: 'Guarda el agua purificada que entrega la purificadora. Es la reserva de todo el prototipo y su nivel se mide de forma continua con el sensor ultrasónico de la tapa.',
      specs: ['Capacidad: 25 L (rango del proyecto: 20–30 L)', 'Recipiente plástico grado alimenticio (HDPE) con tapa', 'Salida inferior con pasamuros de ½″', 'Tapa de llenado para reabastecimiento manual'],
      anim: 'El nivel baja cada vez que la bomba principal pasa agua al depósito secundario.' },
    { id: 'nivel1', corto: 'Sensor de nivel', nombre: 'Sensor de nivel ultrasónico', cat: 'Sensores', costo: 450, estado: 'Estimado',
      que: 'Mide la distancia hasta la superficie del agua y el ESP32 la convierte en porcentaje de llenado. Por debajo del 20 % muestra una alerta en pantalla y envía un aviso por Wi‑Fi.',
      specs: ['JSN‑SR04T impermeable o equivalente', 'Alimentación 5 V, lectura cada 2 s', 'Umbral de alerta configurable (20 %)'],
      anim: 'Ondas que bajan desde la tapa hasta el agua en cada lectura.' },
    { id: 'bomba1', corto: 'Bomba principal', nombre: 'Bomba principal (transferencia)', cat: 'Hidráulico', costo: 1400, estado: 'Estimado',
      que: 'Pasa agua del depósito principal al secundario cuando el secundario baja de nivel. El ESP32 la enciende a través del canal 1 del módulo de relés.',
      specs: ['Bomba de diafragma 12 V DC, autocebante', 'Caudal aprox.: 5 L/min', 'Consumo aprox.: 24 W (2 A)'],
      anim: 'Vibra, su ventilador gira y el agua sube por la manguera hacia el depósito secundario.' },
    { id: 'tanque2', corto: 'Depósito secundario 8 L', nombre: 'Depósito secundario enfriado (8 L)', cat: 'Hidráulico', costo: 500, estado: 'Estimado',
      que: 'Depósito de servicio cercano a la salida enfriado de forma indirecta e higiénica: el serpentín evaporador de cobre abraza sus paredes exteriores sin entrar nunca en contacto con el agua potable ni perforar el tanque. En su interior sólo van la boya de nivel y la sonda DS18B20.',
      specs: ['Capacidad: 8 L (rango del proyecto: 5–10 L), pared lisa grado alimenticio / acero inoxidable para transferencia térmica', 'Enfriamiento indirecto por pared exterior: cero contacto cobre-agua y fácil higienización', 'Entrada superior desde la bomba principal y salida inferior hacia la bomba secundaria'],
      anim: 'El agua se enfría por conducción a través de la pared externa y toma un tono azul más intenso; al entrar agua ambiente del depósito principal, la mezcla eleva la temperatura y activa otro ciclo.' },
    { id: 'nivel2', corto: 'Boya de nivel', nombre: 'Interruptor de nivel (boya)', cat: 'Sensores', costo: 150, estado: 'Estimado',
      que: 'Indica si el depósito secundario está lleno o necesita reposición. Con esta señal el ESP32 decide cuándo encender la bomba principal y evita que las bombas trabajen en seco.',
      specs: ['Interruptor de boya vertical', 'Señal digital (contacto seco)'],
      anim: 'El flotador sube y baja con el agua.' },
    { id: 'temp', corto: 'Sensor DS18B20', nombre: 'Sensor de temperatura DS18B20', cat: 'Sensores', costo: 350, estado: 'Estimado',
      que: 'Sonda sumergible que mide la temperatura del agua en el depósito secundario. Con esta lectura el ESP32 controla el termostato del compresor para vender agua fría: lo enciende a ≥ 9.5 °C y lo apaga al llegar a 8.0 °C, y como seguridad anticongelante lo corta siempre a 2 °C para que el agua nunca se congele. También muestra la temperatura en pantalla.',
      specs: ['DS18B20 encapsulado en acero inoxidable', 'Rango −55 a 125 °C, precisión ±0.5 °C', 'Control termostático con histéresis (8.0–9.5 °C) vía bus 1‑Wire', 'Corte anticongelante a 2 °C (el agua se congela a 0 °C)'],
      anim: 'Se ilumina en cada lectura; el dato viaja por su cable hasta el ESP32 para decidir si activa el compresor.' },
    { id: 'bomba2', corto: 'Bomba secundaria', nombre: 'Bomba secundaria (salida)', cat: 'Hidráulico', costo: 1388, estado: 'Cotizado',
      que: 'Lleva el agua del depósito secundario a la salida, pasando por la cámara UV y el sensor de flujo. Sólo se enciende durante la dispensación (canal 2 del módulo de relés).',
      specs: ['Bomba 12 V DC, caudal aprox. 2 L/min', 'Consumo aprox.: 14 W'],
      anim: 'Vibra y empuja el agua hacia la cámara UV.' },
    { id: 'uv', corto: 'Cámara UV‑C', nombre: 'Cámara de desinfección UV‑C', cat: 'Calidad del agua', costo: 6000, estado: 'Cotizado',
      que: 'El agua atraviesa una cámara con lámpara ultravioleta justo antes de salir. Es una barrera adicional para reducir microorganismos. Se enciende durante la dispensación (canal 4).',
      specs: ['Cámara en línea de acero inoxidable con lámpara UV‑C de 254 nm', 'Consumo aprox.: 10 W', 'Lámpara agotada: residuo especial para gestor autorizado'],
      anim: 'Brilla en violeta mientras el agua pasa por ella.' },
    { id: 'flujo', corto: 'Sensor de flujo', nombre: 'Sensor de flujo YF‑S201', cat: 'Sensores', costo: 450, estado: 'Estimado',
      que: 'Una turbina interna gira con el paso del agua y genera pulsos. El ESP32 cuenta los pulsos (≈450 por litro) para saber cuántos mL se han servido.',
      specs: ['Rango 1–30 L/min, 5–18 V', '≈ 450 pulsos por litro (calibrable)', 'Meta de error ≤ 5 % (requisito R‑01)'],
      anim: 'La turbina gira y el contador de pulsos sube en la pantalla.' },
    { id: 'valvula', corto: 'Electroválvula', nombre: 'Electroválvula NC 12 V', cat: 'Hidráulico', costo: 650, estado: 'Estimado',
      que: 'Válvula solenoide normalmente cerrada: sin energía el agua no sale. El ESP32 la abre con el canal 3 del relé y la cierra al llegar al volumen elegido, sin goteos.',
      specs: ['½″, 12 V DC, normalmente cerrada', 'Consumo aprox.: 6 W mientras está abierta', 'Cierre de seguridad por tiempo máximo'],
      anim: 'El émbolo sube al abrir y su LED se pone verde.' },
    { id: 'boquilla', corto: 'Boquilla y bandeja', nombre: 'Boquilla y bandeja antigoteo', cat: 'Hidráulico', costo: 350, estado: 'Estimado',
      que: 'Boquilla de acero inoxidable por donde sale el agua al envase del usuario. Debajo, una bandeja con rejilla recoge gotas y derrames y los lleva al desagüe.',
      specs: ['Boquilla de acero inoxidable con protector', 'Bandeja con rejilla y salida a desagüe', 'Altura útil para envases de hasta 25 cm'],
      anim: 'El chorro llena el envase hasta el volumen elegido.' },
    { id: 'pantalla', corto: 'ESP32‑S3 + pantalla', nombre: 'ESP32‑S3 con pantalla táctil 2.8″', cat: 'Control y comunicación', costo: 1900, estado: 'Estimado',
      que: 'Es el cerebro del prototipo. Muestra la interfaz (educación ambiental, QR, volumen y progreso), lee los sensores, controla los relés y se comunica por Wi‑Fi con el servidor.',
      specs: ['Microcontrolador ESP32‑S3 con Wi‑Fi 2.4 GHz', 'Pantalla TFT táctil de 2.8″ (320 × 240)', 'Alimentación 5 V, consumo aprox. 1 W', 'Guarda registros localmente si se cae el Wi‑Fi'],
      anim: 'Los anillos y paquetes de luz representan la comunicación Wi‑Fi.' },
    { id: 'reles', corto: 'Módulo de relés + SSR', nombre: 'Módulo de relés (4 ch) + Relé SSR', cat: 'Control y comunicación', costo: 850, estado: 'Estimado',
      que: 'Interfaz de potencia aislada entre el ESP32 (3.3 V) y las cargas. Los 4 canales optoacoplados manejan las cargas de 12 V DC, mientras que el relé de estado sólido (SSR) adicional conmuta el compresor y ventilador de 110 V AC.',
      specs: ['4 canales optoacoplados 12 V DC (CH1 bomba 1 · CH2 bomba 2 · CH3 válvula · CH4 UV)', 'Relé de estado sólido (SSR) dedicado para el compresor de 110 V AC', 'Aislamiento galvánico y protección en cargas inductivas'],
      anim: 'Los LEDs rojos indican canales de 12 V activos y el LED cian del SSR indica compresor encendido.' },
    { id: 'fuente', corto: 'Fuente 12 V', nombre: 'Fuente 12 V + regulador 5 V', cat: 'Eléctrico', costo: 1300, estado: 'Estimado',
      que: 'Convierte la corriente de la toma (110 V AC) en 12 V DC para bombas, válvula y UV. Un regulador reductor entrega 5 V estables al ESP32, la pantalla y los sensores.',
      specs: ['Fuente conmutada 12 V / 5 A (60 W)', 'Regulador buck 12 V → 5 V / 3 A', 'Pico durante la dispensación ≈ 35 W'] },
    { id: 'proteccion', corto: 'Protección y cableado', nombre: 'Protección eléctrica y cableado', cat: 'Eléctrico', costo: 858, estado: 'Cotizado',
      que: 'Interruptor general y fusible en la entrada de corriente, más el cableado del sistema. Permite cortar la energía con seguridad para mantenimiento o ante una fuga.',
      specs: ['Interruptor ON/OFF y portafusible', 'Cable rojo/negro de 12 V, cables de señal y borneras', 'Conexión a tierra del chasis'],
      anim: 'Los cables brillan cuando llevan energía (rojo) o datos (verde y amarillo).' },
    { id: 'caja', corto: 'Caja eléctrica IP65', nombre: 'Compartimento eléctrico IP65', cat: 'Eléctrico', costo: 400, estado: 'Estimado',
      que: 'Caja estanca y barrera antisalpicaduras que separan la electrónica del circuito de agua. Los cables salen por prensaestopas para que una fuga no alcance la fuente ni los relés.',
      specs: ['Caja plástica IP65 con prensaestopas', 'Barrera de acrílico entre la zona hidráulica y la eléctrica', 'Electrónica por encima de cualquier derrame'] },
    { id: 'tuberias', corto: 'Tuberías', nombre: 'Tuberías y conexiones', cat: 'Hidráulico', costo: 1005, estado: 'Estimado',
      que: 'Manguera grado alimenticio, conectores y abrazaderas que unen depósitos, bombas, cámara UV, sensor de flujo, válvula y boquilla.',
      specs: ['Manguera grado alimenticio de ⅜″–½″', 'Conectores rápidos, codos y abrazaderas', 'Recorrido: principal → bomba 1 → secundario → bomba 2 → UV → flujo → válvula → boquilla'],
      anim: 'Las partículas azules muestran el agua moviéndose en cada tramo.' },
    { id: 'vinilo', corto: 'Infografía', nombre: 'Infografía ambiental', cat: 'Interfaz y usuario', costo: 0, estado: 'Incluido en estructura',
      que: 'Vinilo informativo con el mensaje de educación ambiental del proyecto, el dato de impacto y la guía rápida de uso higiénico.',
      specs: ['Vinilo laminado resistente a la humedad', 'Mensaje central, dato de impacto y guía de 3 pasos'] },
    { id: 'celular', corto: 'App / PWA', nombre: 'App / PWA del usuario (simulada)', cat: 'Interfaz y usuario', costo: 0, estado: 'Software',
      que: 'Aplicación web progresiva donde el usuario inicia sesión, escanea el QR del dispensador y paga con saldo virtual de prueba. Muestra su impacto personal.',
      specs: ['Escaneo del QR de sesión', 'Saldo virtual de prueba, sin dinero real', 'Comunicación cifrada (HTTPS) con el servidor'] },
    { id: 'servidor', corto: 'Servidor (API)', nombre: 'Servidor AquaVida (API + base de datos)', cat: 'Interfaz y usuario', costo: 0, estado: 'Software',
      que: 'Valida la sesión y el saldo, autoriza la dispensación y guarda los registros que envía el ESP32: usos, litros, nivel, temperatura y botellas evitadas.',
      specs: ['API con autenticación de usuarios', 'Base de datos de transacciones y lecturas', 'Contador comunitario en tiempo real'] },
    { id: 'toma', corto: 'Toma de llenado', nombre: 'Toma de llenado con conexión rápida', cat: 'Hidráulica', costo: 0, estado: 'Propuesta',
      que: 'Entrada lateral del depósito principal donde el proveedor conecta su manguera para rellenarlo desde afuera, sin abrir el equipo ni tocar el agua. Tiene tapa contra polvo y válvula de cierre; el sensor ultrasónico indica cuándo está lleno.',
      specs: ['Acople rápido de ¾″ grado alimenticio', 'Tapa antipolvo y válvula de bola', 'Se usa en las visitas programadas y en los avisos por nivel bajo', 'Propuesta: no está incluida en el presupuesto'] },
    { id: 'proveedor', corto: 'Proveedor de agua', nombre: 'Proveedor de agua (aviso automático)', cat: 'Interfaz y usuario', costo: 0, estado: 'Servicio externo',
      que: 'Cuando el sensor de nivel marca menos del 20 % en el depósito principal, el ESP32 lo reporta al servidor y el servidor le envía al proveedor un aviso por WhatsApp y correo con el dispensador, el edificio y los litros que faltan. El proveedor confirma, llega y rellena el depósito; el aviso se cierra solo cuando el sensor vuelve a marcar lleno.',
      specs: ['Aviso automático al bajar del 20 % (umbral configurable)', 'Mensaje con dispensador, ubicación, nivel y litros faltantes', 'Estados: enviado → confirmado → reabastecido', 'Lo ve el administrador en su panel'] },
    { id: 'compresor', corto: 'Compresor', nombre: 'Compresor hermético (1/6 HP)', cat: 'Refrigeración', costo: 4500, estado: 'Estimado',
      que: 'Comprime el vapor refrigerante de baja presión proveniente del evaporador y lo impulsa como gas caliente de alta presión hacia el condensador. El ESP32 lo enciende mediante el relé SSR según la temperatura medida en el depósito secundario.',
      specs: ['Compresor hermético 110 V AC, 1/6 HP (≈ 120 W)', 'Refrigerante R134a / R600a con protector térmico PTC', 'Montado sobre silentblocks antivibración en la base derecha'],
      anim: 'Vibra al trabajar y empuja gas caliente (partículas naranjas) por la línea de descarga.' },
    { id: 'condensador', corto: 'Condensador', nombre: 'Condensador aleteado + ventilador', cat: 'Refrigeración', costo: 2200, estado: 'Estimado',
      que: 'Intercambiador de calor de tubos de cobre y aletas de aluminio con ventilador axial. Rechaza hacia el exterior el calor absorbido del depósito secundario, condensando el gas refrigerante a líquido de alta presión.',
      specs: ['Serpentín de cobre con 20 aletas disipadoras de aluminio', 'Ventilador axial de tiro forzado (≈ 12 W)', 'Instalado en el lateral derecho para máxima ventilación'],
      anim: 'El ventilador gira mientras el compresor opera y enfría el refrigerante hasta licuarlo.' },
    { id: 'deposito_refrig', corto: 'Depósito refrigerante', nombre: 'Depósito de refrigerante (recibidor + filtro)', cat: 'Refrigeración', costo: 1400, estado: 'Estimado',
      que: 'Recipiente vertical presurizado que almacena la reserva de refrigerante líquido a alta presión y estabiliza el flujo ante cambios de demanda. Incluye válvula Rotalock de servicio, manómetro de alta, visor de líquido y filtro secador.',
      specs: ['Recibidor vertical de acero con válvula Rotalock de latón', 'Manómetro de alta presión (PSI) y visor de humedad', 'Filtro secador deshidratante de cobre en la salida de líquido'],
      anim: 'Almacena refrigerante líquido (partículas ámbar) y lo entrega limpio hacia la válvula de expansión.' },
    { id: 'valvula_exp', corto: 'Válvula de expansión', nombre: 'Válvula de expansión termostática (TXV)', cat: 'Refrigeración', costo: 1500, estado: 'Estimado',
      que: 'Dispositivo dosificador que estrangula el líquido de alta presión generando una caída súbita de presión y temperatura antes del evaporador. Su bulbo capilar sensa la línea de succión para regular el sobrecalentamiento.',
      specs: ['Cuerpo de latón forjado con cabezal termostático de diafragma', 'Tubo capilar de cobre conectado al bulbo sensor en la succión', 'Solenoide auxiliar con indicador LED de dosificación fría'],
      anim: 'Su LED brilla en cian cuando expande el refrigerante frío hacia el serpentín del depósito secundario.' },
    { id: 'evaporador', corto: 'Serpentín evaporador', nombre: 'Serpentín evaporador externo de cobre', cat: 'Refrigeración', costo: 1200, estado: 'Estimado',
      que: 'Serpentín helicoidal de cobre enrollado por el exterior alrededor del depósito secundario de 8 L y fijado con flejes térmicos de aluminio. Enfría el agua de forma higiénica e indirecta por conducción a través de la pared, evitando contaminación metálica, oxidación o perforaciones en el recipiente de agua potable.',
      specs: ['8 espiras externas de cobre de ⅜″ ceñidas al perímetro exterior del depósito secundario', 'Transferencia térmica indirecta (sin contacto directo con el agua potable)', 'Fijación externa con bandas térmicas de aluminio y acoples roscados de latón'],
      anim: 'Las partículas cian recorren las espiras externas alrededor del depósito mientras absorben calor y bajan la temperatura hasta 8.0 °C.' },
    { id: 'tuberias_cobre', corto: 'Tuberías de cobre', nombre: 'Tuberías de cobre frigoríficas y aislamiento', cat: 'Refrigeración', costo: 1600, estado: 'Estimado',
      que: 'Circuito cerrado de tuberías de cobre que interconecta compresor, condensador, depósito de refrigerante, filtro secador, válvula de expansión y evaporador. La línea de retorno cuenta con aislamiento elastomérico anticondensación.',
      specs: ['Tubería de cobre tipo L de ¼″ (líquido) y ⅜″ (descarga y succión)', 'Aislamiento térmico elastomérico en la línea de succión', 'Flujo codificado: naranja (descarga), ámbar (líquido), cian (expansión), azul (succión)'],
      anim: 'Las partículas cambian de color según el estado termodinámico del refrigerante en cada tramo.' },
  ],
  presupuestoMax: 35000,

  refrigeracion: {
    tempAmbiente: 26.4,
    tempObjetivo: 8.0,
    histeresis: 1.5,            // enciende a >= 9.5 °C, apaga a <= 8.0 °C
    tempMinima: 2.0,            // corte anticongelante: el compresor nunca deja bajar el agua de 2 °C (se congela a 0 °C)
    tasaEnfriamientoCps: 0.45,  // °C/s simulados para observar el enfriamiento en vivo
    tasaCalentamientoCps: 0.015,// el ambiente entibia el agua lentamente con el compresor apagado (no hay calentador)
  },

  energia: {
    tarifaKWh: 11,          // RD$ por kWh (Planificación, supuestos)
    horasEncendido: 24,     // horas al día con el ESP32 y la pantalla encendidos
    esp32W: 1.0, sensoresW: 0.25, bomba1W: 24, bomba2W: 14, valvulaW: 6, uvW: 10, releW: 0.36,
    compresorW: 120, ventiladorCondW: 12,
    copRefrigeracion: 2.2,      // COP efectivo del ciclo frigorífico
    horasMantCompresorDia: 2.8, // horas/día de mantenimiento térmico del depósito secundario
    uvExtraHorasDia: 0.5,       // ciclos UV de mantenimiento sin dispensar
    perdidasFuente: 0.10,       // 10 % de pérdidas en la fuente DC
    referenciaCompletaKWhDia: 2.04, // versión completa con refrigeración (Planificación, Tabla 5)
  },

  // Ventas estimadas por día para la sección «Energía y ventas»
  ventasPorDia: { 250: 20, 500: 30, 750: 10 },
};

/* ========================================================================== */

const $ = s => document.querySelector(s);
const loadingEl = $('#loading');
let THREE, OrbitControls;
try {
  if (window.THREE && window.OrbitControls) {
    // Versión incrustada (demo en un solo archivo): Three.js ya viene cargado en la página.
    THREE = window.THREE; OrbitControls = window.OrbitControls;
  } else {
    // Plataforma: Three.js se sirve desde el propio servidor (sin CDN externo, compatible con la CSP estricta).
    THREE = await import('/static/vendor/three.module.js');
    ({ OrbitControls } = await import('/static/vendor/OrbitControls.js'));
  }
} catch (err) {
  loadingEl.textContent = 'No se pudo cargar el motor 3D. Recarga la página.';
  throw err;
}

/* ---------- Formatos ---------- */
const nf = (d) => new Intl.NumberFormat('es-DO', { minimumFractionDigits: d, maximumFractionDigits: d });
const NF0 = nf(0), NF1 = nf(1), NF2 = nf(2);
const f0 = v => NF0.format(v), f1 = v => NF1.format(v), f2 = v => NF2.format(v);
const money = v => 'RD$' + NF2.format(v);
const money0 = v => 'RD$' + NF0.format(v);
const PART = Object.fromEntries(CONFIG.piezas.map(p => [p.id, p]));
const H = CONFIG.hidraulica, EN = CONFIG.energia, RF = CONFIG.refrigeracion;
const priceOf = ml => (CONFIG.volumenes.find(v => v.ml === ml) || { precio: 0 }).precio;
function botellasTxt(ml, short = false) {
  const b = ml / CONFIG.botellaRefML;
  if (Math.abs(b - 0.5) < 1e-6) return short ? '½ botellita' : 'media botellita';
  if (Math.abs(b - 1) < 1e-6) return '1 botellita';
  if (Math.abs(b - 1.5) < 1e-6) return '1½ botellitas';
  if (Math.abs(b - 2) < 1e-6) return '2 botellitas';
  return f1(b) + ' botellitas';
}

/* ---------- Estado ---------- */
const S = {
  tank1: H.nivelInicialPrincipal, tank2: H.nivelInicialSecundario, temp: 14.5,
  active: { bomba1: false, bomba2: false, valvula: false, uv: false, compresor: false },
  realML: 0, sensorML: 0, targetML: 0, pulses: 0, err: 0, cutoff: false,
  selML: 0, running: false, auto: false, token: 0, speed: 1,
  screen: 'idle', phone: 'home', phoneOn: false, qrScanned: false, valStage: 0, authorized: false,
  saldo: CONFIG.usuario.saldoInicial, userBottles: CONFIG.usuario.botellasSemestre,
  usos: 0, litros: 0, botellas: 0, energyWh: 0,
  com: { litros: CONFIG.comunidad.litros, botellas: CONFIG.comunidad.botellas },
  log: [], alertSent: false, refilling: false, step: -1,
  tap: null, choice: null, bottleIn: false, exploded: 0, lastDone: null,
};
// Estado del modo En vivo (conectado a la plataforma)
const LIVE = {
  id: 'AV-01', timer: null, ok: true, phase: null, me: null, csrf: null, buying: false,
  qrCode: null, qrImg: null, codeExp: 0, prevSec: null, pumpUntil: 0, doneUntil: 0,
  msg: '', msgUntil: 0, statusKey: '', dispensers: [], mine: false,
};
const DEMO_NAME = CONFIG.usuario.nombre, DEMO_DISP = CONFIG.proyecto.dispensador;
S.live = false;
// Simulación de uso (pestaña «Simulación de uso»): estado compartido; el motor está en simulacion-uso.js
const USO = { activo: false, corriendo: false, sim: null, vel: 60, rapido: false, pool: [], visitaId: 0, lastP: null, llego: 0, last: 0 };
// Modo presentación (números de arriba): manual = avanza sólo cuando el presentador lo pide;
// manualUntil = último paso que se puede reproducir; paused = congelado esperando; ff = adelantar rápido.
S.manual = false; S.manualUntil = -1; S.paused = false; S.ff = false;
let simT = 0;
const waiters = [];
const cancelErr = () => Object.assign(new Error('cancel'), { cancel: true });
function wait(sec) { const tok = S.token; return new Promise((res, rej) => waiters.push({ at: simT + sec, res, rej, tok })); }
function until(fn) { const tok = S.token; return new Promise((res, rej) => waiters.push({ fn, res, rej, tok })); }
function pumpWaiters() {
  for (let i = waiters.length - 1; i >= 0; i--) {
    const w = waiters[i];
    if (w.tok !== S.token) { waiters.splice(i, 1); w.rej(cancelErr()); continue; }
    if ((w.fn && w.fn()) || (w.at !== undefined && simT >= w.at)) { waiters.splice(i, 1); w.res(); }
  }
}

/* ==========================================================================
   ESCENA 3D
   ========================================================================== */
const canvas = $('#gl'), view = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
camera.position.set(14.5, 11, 21);
// Cámara fácil de mover: arrastrar = girar · clic derecho, Shift o dos dedos = desplazar · rueda = acercar hacia el
// puntero · flechas = desplazar · doble clic = acercarse a ese punto · botones de vistas rápidas.
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.09;
controls.target.set(0.4, 6.4, 0);
controls.minDistance = 1.2; controls.maxDistance = 120;
controls.maxPolarAngle = Math.PI * 0.495;      // casi a ras del piso, sin atravesarlo
controls.screenSpacePanning = true;            // desplazar mueve la vista como en un mapa
controls.zoomToCursor = true;                  // la rueda acerca hacia donde apunta el mouse
controls.rotateSpeed = 0.75; controls.panSpeed = 1.1; controls.zoomSpeed = 1.15; controls.keyPanSpeed = 22;
canvas.tabIndex = 0; controls.listenToKeyEvents(canvas); // flechas para desplazar (con la vista seleccionada; no choca con el modo presentación)
// Que el punto de mira nunca se pierda fuera del campus ni bajo el piso
controls.addEventListener('change', () => {
  const t = controls.target;
  t.x = Math.max(-60, Math.min(60, t.x)); t.z = Math.max(-60, Math.min(60, t.z)); t.y = Math.max(0.3, Math.min(24, t.y));
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa4ad, 1.25));
const sun = new THREE.DirectionalLight(0xffffff, 2.1);
sun.position.set(8, 18, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 16, bottom: -4, near: 1, far: 50 });
sun.shadow.bias = -0.0004;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xcfe8ff, 0.6); fill.position.set(-10, 8, -6); scene.add(fill);

/* ==========================================================================
   CAMPUS (estilizado, inspirado en el recinto de la UCE en San Pedro de Macorís)
   Rectoría con base terracota, franja blanca y cornisa marrón; banderas; palmas; setos recortados;
   césped; plaza adoquinada frente al dispensador (donde hacen fila los estudiantes) y un carril de
   servicio a la izquierda por donde entra el camión del proveedor. Todo hecho con geometría simple.
   ========================================================================== */
const floorMat = new THREE.MeshStandardMaterial({ color: 0x8fbf6a, roughness: 1 });         // césped
const floor = new THREE.Mesh(new THREE.CircleGeometry(240, 96), floorMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(40, 40, 0xbfcfd3, 0xbfcfd3); grid.visible = false; scene.add(grid); // (sin cuadrícula en el campus)
const campus = new THREE.Group(); scene.add(campus);
const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
function buildCampus() { // se llama después de definir materiales y ayudantes
  const cm = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; campus.add(m); return m; };
  const flat = (w, d, mat, x, z, y = 0.01) => { const m = cm(new THREE.PlaneGeometry(w, d), mat, x, y, z); m.rotation.x = -Math.PI / 2; return m; };
  const tex = (w, h, paint, rx = 1, ry = 1) => { const t = canvasTex(w, h); paint(t.ctx, w, h); t.tex.wrapS = t.tex.wrapT = THREE.RepeatWrapping; t.tex.repeat.set(rx, ry); t.tex.needsUpdate = true; return t.tex; };
  // Cielo tropical (degradado) con niebla suave en el horizonte
  skyMat.map = tex(8, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3f8fd6'); g.addColorStop(0.42, '#8cc6ef'); g.addColorStop(0.5, '#dcefff'); g.addColorStop(1, '#dcefff'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), skyMat));
  scene.fog = new THREE.Fog(0xdcefff, 150, 400);
  // Nubes
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.3, r = 230 + (i % 3) * 40, g = new THREE.Group();
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(9 + (k % 2) * 5, 12, 8), cloudMat); s.position.set(k * 11 - 16, (k % 2) * 3, (k % 3) * 4); s.scale.y = 0.55; g.add(s); }
    g.position.set(Math.cos(a) * r, 85 + (i % 4) * 12, Math.sin(a) * r); g.lookAt(0, 85, 0); campus.add(g);
  }
  // Plaza adoquinada frente al dispensador (aquí hacen fila los estudiantes)
  const paveTex = tex(256, 256, (c) => { c.fillStyle = '#d9d3c7'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#bdb4a4'; c.lineWidth = 3;
    for (let i = 0; i <= 256; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); }
    c.fillStyle = 'rgba(160,92,60,.18)'; for (let i = 0; i < 256; i += 64) for (let j = 0; j < 256; j += 64) c.fillRect(i + 2, j + 2, 28, 28); }, 6, 7);
  const paveMat = new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.95 });
  flat(22, 26, paveMat, 4, 4);                                          // plaza (x -7..15, z -9..17)
  flat(6, 60, paveMat, 4, 47, 0.008);                                   // andén hacia los edificios (+z)
  flat(60, 6, paveMat, 45, 2, 0.008);                                   // andén hacia la derecha
  flat(6, 50, paveMat, 4, -34, 0.008);                                  // andén hacia la Rectoría
  // Carril de servicio (asfalto) por donde llega el camión del proveedor
  const roadTex = tex(256, 64, (c) => { c.fillStyle = '#4a5055'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#e8d36a'; for (let x = 8; x < 256; x += 64) c.fillRect(x, 30, 32, 4); }, 12, 1);
  flat(96, 8.5, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }), -55, 7.4, 0.012);
  flat(96, 0.6, new THREE.MeshStandardMaterial({ color: 0xcfc8ba }), -55, 3.0, 0.014);   // bordillo
  flat(96, 0.6, new THREE.MeshStandardMaterial({ color: 0xcfc8ba }), -55, 11.8, 0.014);
  // Materiales del campus
  const M2 = { terra: std(0xb5543a, 0, 0.85), white: std(0xf2efe6, 0, 0.8), cornice: std(0x6b3a2a, 0, 0.7), glass: std(0x23384a, 0.4, 0.2),
    cream: std(0xeadfc6, 0, 0.85), green: std(0x2e7d4f, 0.1, 0.6), hedge: std(0x2f6b2e, 0, 0.95), trunk: std(0x8a6a4a, 0, 0.95),
    frond: new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.9, side: THREE.DoubleSide }), leaf: std(0x3c7a37, 0, 0.95),
    pole: std(0xd9dde0, 0.8, 0.3), bench: std(0x7a5236, 0, 0.8), metal: std(0x3a4247, 0.6, 0.4), roof: std(0x8a4a33, 0, 0.8) };
  const box = (w, h, d, mat, x, y, z) => cm(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  // Rectoría (al fondo): base terracota, franja blanca inclinada, cornisa marrón, vidrios oscuros y columnas
  { const z = -46, W = 70;
    box(W, 9, 14, M2.terra, 0, 4.5, z); box(W + 1, 1.2, 15, M2.cornice, 0, 9.6, z);
    const band = box(W - 18, 8, 1.2, M2.white, 0, 14.2, z + 6.6); band.rotation.x = -0.12;           // franja blanca
    box(W - 16, 1, 3, M2.cornice, 0, 18.4, z + 6); box(W, 7, 12, M2.white, 0, 14, z - 1); box(W + 1, 1, 13, M2.cornice, 0, 17.8, z - 1);
    for (let x = -30; x <= 30; x += 6) box(4, 3.5, 0.3, M2.glass, x, 5, z + 7.1);
    for (let x = -32; x <= 32; x += 4) box(0.6, 9, 0.6, M2.white, x, 4.5, z + 7.6);                    // columnas blancas
    box(14, 6, 0.3, M2.glass, 0, 3, z + 7.2);                                                           // entrada
    // Banderas: República Dominicana (cuarteles azul/rojo con cruz blanca) y una verde institucional
    const flagTex = tex(96, 64, (c) => { c.fillStyle = '#002d62'; c.fillRect(0, 0, 44, 28); c.fillRect(52, 36, 44, 28); c.fillStyle = '#ce1126'; c.fillRect(52, 0, 44, 28); c.fillRect(0, 36, 44, 28); c.fillStyle = '#fff'; c.fillRect(44, 0, 8, 64); c.fillRect(0, 28, 96, 8); });
    const flags = [new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: 0x1f7a3f, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide })];
    [-9, 0, 9].forEach((x, i) => { cm(new THREE.CylinderGeometry(0.18, 0.22, 17, 10), M2.pole, x, 8.5, z + 16); const f = cm(new THREE.PlaneGeometry(4.2, 2.8), flags[i], x + 2.2, 15.3, z + 16); f.userData.flag = true; });
    for (let x = -32; x <= 32; x += 2.2) box(2, 1.3, 1.6, M2.hedge, x, 0.65, z + 10.5);              // setos recortados
  }
  // Edificio académico (izquierda): crema, 3 pisos con pasillos, barandas y marcos verdes
  { const x = -62, z = -18;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI / 2.6; campus.add(g);
    const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); return m; };
    add(new THREE.BoxGeometry(48, 18, 12), M2.cream, 0, 9, 0); add(new THREE.BoxGeometry(49, 1, 14), M2.roof, 0, 18.4, 0);
    for (let f = 0; f < 3; f++) {
      add(new THREE.BoxGeometry(48, 0.5, 3), M2.white, 0, 6 * f + 0.25, 7.4);                   // losa del pasillo
      add(new THREE.BoxGeometry(48, 1.2, 0.2), M2.green, 0, 6 * f + 1.1 + (f ? 0 : 99), 8.8);     // baranda
      for (let k = -21; k <= 21; k += 6) { add(new THREE.BoxGeometry(3, 3.2, 0.2), M2.glass, k, 6 * f + 3, 6.05); add(new THREE.BoxGeometry(3.4, 0.3, 0.3), M2.green, k, 6 * f + 4.7, 6.1); }
    }
    for (let k = -24; k <= 24; k += 6) add(new THREE.BoxGeometry(0.7, 18, 0.7), M2.white, k, 9, 8.8);
    add(new THREE.BoxGeometry(5, 19, 13), M2.terra, -26, 9.5, 0);                                  // escalera terracota
  }
  // Edificio de aulas (derecha): terracota con franja blanca
  { const g = new THREE.Group(); g.position.set(64, 0, -6); g.rotation.y = -Math.PI / 2.4; campus.add(g);
    const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); return m; };
    add(new THREE.BoxGeometry(40, 12, 11), M2.terra, 0, 6, 0); add(new THREE.BoxGeometry(40, 3.5, 11.4), M2.white, 0, 13.6, 0);
    add(new THREE.BoxGeometry(41, 0.8, 12), M2.cornice, 0, 15.7, 0);
    for (let k = -16; k <= 16; k += 5) for (const y of [3.5, 8.5]) add(new THREE.BoxGeometry(3, 2.6, 0.2), M2.glass, k, y, 5.6);
  }
  // Letrero del edificio junto a la plaza
  { const sTex = tex(256, 96, (c) => { c.fillStyle = '#1f7a3f'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#f5d046'; c.fillRect(0, 84, 256, 12);
      c.fillStyle = '#fff'; c.font = '800 40px "Baloo 2", system-ui'; c.fillText('Edificio I', 20, 52); c.font = '600 18px "Baloo 2", system-ui'; c.fillText('Bebedero AquaVida · Campus', 20, 76); });
    box(0.3, 4, 0.3, M2.metal, 13.2, 2, -6.5); box(0.3, 4, 0.3, M2.metal, 18.8, 2, -6.5);
    cm(new THREE.PlaneGeometry(6, 2.25), new THREE.MeshStandardMaterial({ map: sTex }), 16, 4.6, -6.3); }
  // Palmas (tronco curvo + hojas caídas) y árboles redondos
  const frondGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.9, 2.6, 0, 6.2); s.quadraticCurveTo(-0.9, 2.6, 0, 0); return new THREE.ShapeGeometry(s, 6); })();
  const palm = (x, z, h = 13, lean = 0.6) => {
    const pts = []; for (let i = 0; i <= 6; i++) { const k = i / 6; pts.push(new THREE.Vector3(x + Math.sin(k * 1.4) * lean * 2, k * h, z + Math.sin(k * 1.2) * lean)); }
    const curve = new THREE.CatmullRomCurve3(pts); cm(new THREE.TubeGeometry(curve, 10, 0.42, 7), M2.trunk);
    const top = pts[6];
    for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(frondGeo, M2.frond); f.position.copy(top); f.rotation.set(-1.0 - (i % 2) * 0.35, i / 8 * Math.PI * 2, 0, 'YXZ'); campus.add(f); }
  };
  [[-12, -12], [20, -12], [-14, 20], [22, 22], [30, -20], [-30, -24], [-24, 30], [34, 14], [12, -30], [-6, -30], [40, 36], [-40, 18], [-20, -38], [26, -40]].forEach(([x, z], i) => palm(x, z, 12 + (i % 3) * 2.5, 0.4 + (i % 4) * 0.25));
  const tree = (x, z, r = 4.5) => { cm(new THREE.CylinderGeometry(0.5, 0.7, 5, 8), M2.trunk, x, 2.5, z); [[0, 0, 0], [r * 0.6, -0.8, 0.4], [-r * 0.5, -1, -0.5], [0.3, 1.3, r * 0.4]].forEach(([dx, dy, dz]) => cm(new THREE.SphereGeometry(r * 0.8, 10, 8), M2.leaf, x + dx, 6.5 + dy, z + dz)); };
  [[-46, 40], [52, 34], [-38, -44], [44, -38], [70, 30], [-70, 30], [-8, 70], [30, 70]].forEach(([x, z]) => tree(x, z));
  // Bancas alrededor de la plaza
  const bench = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; campus.add(g);
    const a = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); };
    a(new THREE.BoxGeometry(5, 0.3, 1.4), M2.bench, 0, 1.6, 0); a(new THREE.BoxGeometry(5, 1.2, 0.25), M2.bench, 0, 2.5, -0.6);
    for (const dx of [-2.2, 2.2]) a(new THREE.BoxGeometry(0.25, 1.6, 1.2), M2.metal, dx, 0.8, 0); };
  bench(13.5, 8, -Math.PI / 2); bench(13.5, 14, -Math.PI / 2); bench(-4.5, 15, Math.PI / 2);
}
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function applyTheme() {
  // El campus siempre es de día; en modo oscuro el cielo pasa a atardecer
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  scene.background = new THREE.Color(dark ? '#1d2b45' : '#dcefff');
  if (scene.fog) scene.fog.color.set(dark ? 0x3a3f5a : 0xdcefff);
  skyMat.color.set(dark ? 0x9a8cb8 : 0xffffff);
  floorMat.color.set(dark ? 0x5f8a4a : 0x8fbf6a);
  drawChartsSoon();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ---------- Materiales ---------- */
const std = (color, metalness = 0.1, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const clear = (color, opacity, extra = {}) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: 0.15, metalness: 0, side: THREE.DoubleSide, ...extra });
const M = {
  alu: std(0xb6c1c9, 0.75, 0.32), panel: std(0xe9eef0, 0.05, 0.7), dark: std(0x2a3237, 0.2, 0.55),
  hdpe: clear(0xeef5f7, 0.26), lid: std(0xf3f6f7, 0.0, 0.5), water: clear(0x2a98d4, 0.55, { side: THREE.FrontSide }),
  steel: std(0xd3d9dd, 0.9, 0.22), brass: std(0xc9a14a, 0.85, 0.3), black: std(0x1c2124, 0.2, 0.55),
  pumpHead: std(0x2c5872, 0.2, 0.45), pcbBlue: std(0x1d4f9e, 0.1, 0.55), pcbGreen: std(0x1f6b45, 0.1, 0.55),
  pcbYellow: std(0xd9b230, 0.1, 0.5), relay: std(0x2463d1, 0.1, 0.4), term: std(0x2f8f55, 0.1, 0.5),
  psu: std(0xaeb6bb, 0.8, 0.35), pipe: clear(0xdbe8ec, 0.42), acrylic: clear(0xcfe3ea, 0.09),
  smoked: clear(0x1d2c33, 0.38), ipbox: clear(0x9aa8ae, 0.22), blueCap: std(0x2a7fc9, 0.1, 0.4),
  eco: std(0x2c9e66, 0.1, 0.5), red: std(0xc23b3b, 0.1, 0.5), white: std(0xf7f9fa, 0, 0.6),
  copper: std(0xc8743c, 0.88, 0.24), copperCold: std(0xb37752, 0.82, 0.28),
  compBody: std(0x161b1e, 0.45, 0.32), receiver: std(0x234c5a, 0.55, 0.38),
  foam: std(0x1e2428, 0.02, 0.92),
};

/* ---------- Ayudantes de geometría ---------- */
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (r, h, seg = 28, r2) => new THREE.CylinderGeometry(r2 ?? r, r, h, seg);
function mk(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (!mat.transparent) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
function edges(geo, x, y, z, color = 0x9fb3ba, opacity = 0.7) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  l.position.set(x, y, z); return l;
}
function roundedPath(pts, r = 0.12) {
  const P = pts.map(p => new THREE.Vector3(...p));
  const path = new THREE.CurvePath();
  let cur = P[0].clone();
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    if (!c) { path.add(new THREE.LineCurve3(cur, b.clone())); break; }
    const d1 = b.clone().sub(a), d2 = c.clone().sub(b);
    const rr = Math.min(r, d1.length() / 2, d2.length() / 2);
    const p1 = b.clone().sub(d1.normalize().multiplyScalar(rr));
    const p2 = b.clone().add(d2.normalize().multiplyScalar(rr));
    if (cur.distanceTo(p1) > 1e-4) path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    cur = p2;
  }
  return path;
}
function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { cv, ctx: cv.getContext('2d'), tex };
}

buildCampus();

/* ---------- Registro de piezas ---------- */
const parts = {};
function makePart(id, explode = [0, 0, 0]) {
  const g = new THREE.Group(); g.userData.partId = id; scene.add(g);
  parts[id] = { id, group: g, explode: new THREE.Vector3(...explode), mats: [], anchor: null, visible: () => g.visible };
  return g;
}

/* ===== Estructura ===== */
const panelsMeshes = [];
const repaintStatic = [];
{
  const g = makePart('estructura');
  const post = BX(0.2, 12, 0.2);
  for (const x of [-2.7, 2.7]) for (const z of [-1.9, 1.9]) g.add(mk(post, M.alu, x, 6, z));
  const rx = BX(5.6, 0.2, 0.2), rz = BX(0.2, 0.2, 4.0);
  for (const y of [0.1, 4.5, 7.9, 11.9]) {
    for (const z of [-1.9, 1.9]) g.add(mk(rx, M.alu, 0, y, z));
    for (const x of [-2.7, 2.7]) g.add(mk(rz, M.alu, x, y, 0));
  }
  g.add(mk(BX(5.4, 0.12, 3.8), M.panel, 0, 0.12, 0));
  g.add(mk(BX(5.4, 0.1, 3.8), M.panel, 0, 4.6, 0));
  g.add(mk(BX(5.4, 0.1, 3.8), M.panel, 0, 8.0, 0));
  for (const x of [-2.7, 2.7]) for (const z of [-1.9, 1.9]) g.add(mk(CY(0.16, 0.08), M.black, x, 0.04, z));
  const pmat = M.acrylic;
  const pBack = mk(new THREE.PlaneGeometry(5.6, 11.8), pmat, 0, 6, -2.02);
  const pL = mk(new THREE.PlaneGeometry(4.0, 11.8), pmat, -2.82, 6, 0); pL.rotation.y = Math.PI / 2;
  const pR = mk(new THREE.PlaneGeometry(4.0, 11.8), pmat, 2.82, 6, 0); pR.rotation.y = Math.PI / 2;
  for (const p of [pBack, pL, pR]) { p.userData.pickThrough = true; p.renderOrder = 6; g.add(p); panelsMeshes.push(p); }
  // Letrero superior
  const sg = canvasTex(640, 120);
  const paintSign = () => { const c = sg.ctx; c.clearRect(0, 0, 640, 120);
  c.fillStyle = '#0c3346'; c.beginPath(); c.roundRect(0, 0, 640, 120, 24); c.fill();
  c.fillStyle = '#ffffff'; c.font = '800 64px "Baloo 2", system-ui, sans-serif'; c.textBaseline = 'middle';
  c.fillText(CONFIG.proyecto.nombre, 110, 66);
  c.fillStyle = '#7fd6e6'; c.font = '600 26px "Baloo 2", system-ui, sans-serif'; c.fillText('UCE · Prototipo', 420, 68);
  c.fillStyle = '#38c1d7'; c.beginPath(); c.moveTo(62, 18); c.bezierCurveTo(90, 50, 96, 64, 96, 76); c.arc(62, 76, 34, 0, Math.PI); c.bezierCurveTo(28, 64, 34, 50, 62, 18); c.fill(); sg.tex.needsUpdate = true; };
  paintSign(); repaintStatic.push(paintSign);
  const sign = mk(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshBasicMaterial({ map: sg.tex, transparent: true, toneMapped: false }), 0, 12.4, 1.9);
  g.add(sign); parts.estructura.signTex = sg;
}

/* ===== Depósito principal ===== */
const T1 = { x: -0.95, y0: 8.05, h: 2.8, w: 3.1, d: 3.0, innerH: 2.62 };
let water1;
{
  const g = makePart('tanque1', [0, 3.0, 0]);
  const geo = BX(T1.w, T1.h, T1.d);
  const tank = mk(geo, M.hdpe, T1.x, T1.y0 + T1.h / 2, 0); tank.renderOrder = 3; g.add(tank);
  g.add(edges(geo, T1.x, T1.y0 + T1.h / 2, 0));
  const wg = BX(T1.w - 0.1, 1, T1.d - 0.1); wg.translate(0, 0.5, 0);
  water1 = mk(wg, M.water, T1.x, T1.y0 + 0.06, 0); water1.userData.noGlow = true; water1.renderOrder = 2; g.add(water1);
  g.add(mk(BX(3.2, 0.1, 3.1), M.lid, T1.x, T1.y0 + T1.h + 0.05, 0));
  g.add(mk(CY(0.3, 0.14), M.blueCap, -1.75, T1.y0 + T1.h + 0.17, 0.6));
  const outlet = mk(CY(0.08, 0.16), M.white, 0.69, 8.3, -0.9); outlet.rotation.z = Math.PI / 2; g.add(outlet);
}
/* ===== Toma de llenado (por aquí el proveedor conecta la manguera) ===== */
const INLET = new THREE.Vector3(-3.42, 8.55, 0.6);
{
  const g = makePart('toma', [-1.6, 3.0, 0]);
  const pipe = mk(CY(0.12, 0.95, 16), M.white, -2.95, 8.55, 0.6); pipe.rotation.z = Math.PI / 2; g.add(pipe);   // atraviesa el panel
  const ring = mk(CY(0.2, 0.18, 18), M.brass, -3.32, 8.55, 0.6); ring.rotation.z = Math.PI / 2; g.add(ring);   // acople rápido
  const cap = mk(CY(0.17, 0.12, 18), M.blueCap, -3.46, 8.55, 0.6); cap.rotation.z = Math.PI / 2; g.add(cap);   // tapa antipolvo
  g.add(mk(BX(0.08, 0.5, 0.08), M.red, -3.05, 8.85, 0.6));                                                    // palanca de la válvula
  g.add(mk(BX(0.06, 0.5, 0.5), M.dark, -2.83, 8.55, 0.6));                                                     // brida en el panel
}
/* ===== Sensor ultrasónico (nivel 1) ===== */
const US = new THREE.Vector3(-0.2, 10.85, -0.8);
{
  const g = makePart('nivel1', [0, 4.6, 0]);
  g.add(mk(CY(0.11, 0.28), M.black, US.x, 10.98, US.z));
  g.add(mk(BX(0.46, 0.06, 0.32), M.pcbGreen, 0.25, 10.99, -0.8));
  g.add(mk(BX(0.12, 0.08, 0.1), M.black, 0.4, 11.06, -0.8));
}

/* ===== Bomba genérica ===== */
const pumpFans = {}, pumpBodies = {};
function buildPump(id, g, headX, y, z, motorDir, headSize, motorR, motorLen, inletTop, outletSide) {
  const body = new THREE.Group(); g.add(body);
  body.add(mk(BX(headSize, headSize, headSize), M.pumpHead, headX, y, z));
  const mx = headX + motorDir * (headSize / 2 + motorLen / 2);
  const motor = mk(CY(motorR, motorLen), M.black, mx, y, z); motor.rotation.z = Math.PI / 2; body.add(motor);
  const ring = mk(CY(motorR + 0.01, 0.06), M.steel, headX + motorDir * (headSize / 2 + 0.03), y, z); ring.rotation.z = Math.PI / 2; body.add(ring);
  const fan = new THREE.Group(); fan.position.set(mx + motorDir * (motorLen / 2 + 0.03), y, z);
  for (let i = 0; i < 4; i++) { const b = mk(BX(0.02, motorR * 1.6, 0.06), M.steel); b.rotation.x = i * Math.PI / 4; fan.add(b); }
  fan.add(mk(CY(0.04, 0.05), M.steel).rotateZ(Math.PI / 2));
  body.add(fan);
  const top = mk(CY(0.05, 0.18), M.white, headX, y + headSize / 2 + 0.09, z); body.add(top);
  const side = mk(CY(0.05, 0.16), M.white, headX + outletSide * (headSize / 2 + 0.08), y, z); side.rotation.z = Math.PI / 2; body.add(side);
  g.add(mk(BX(headSize + motorLen + 0.3, 0.05, headSize + 0.15), M.dark, headX + motorDir * (motorLen / 2), y - headSize / 2 - 0.03, z));
  pumpFans[id] = fan; pumpBodies[id] = body;
}
{ const g = makePart('bomba1', [0.4, 1.4, -2.4]); buildPump('bomba1', g, 0.3, 4.92, -0.9, -1, 0.38, 0.2, 0.62, true, 1); }

/* ===== Depósito secundario + sensores ===== */
const T2 = { x: -1.65, y0: 4.65, h: 2.2, w: 1.8, d: 2.0, z: -0.7, innerH: 2.05 };
let water2, floatMesh;
{
  const g = makePart('tanque2', [-2.0, 0.9, -0.6]);
  const geo = BX(T2.w, T2.h, T2.d);
  const tank = mk(geo, M.hdpe, T2.x, T2.y0 + T2.h / 2, T2.z); tank.renderOrder = 3; g.add(tank);
  g.add(edges(geo, T2.x, T2.y0 + T2.h / 2, T2.z));
  const wg = BX(T2.w - 0.1, 1, T2.d - 0.1); wg.translate(0, 0.5, 0);
  water2 = mk(wg, M.water.clone(), T2.x, T2.y0 + 0.05, T2.z); water2.userData.noGlow = true; water2.renderOrder = 2; g.add(water2);
  g.add(mk(BX(1.9, 0.08, 2.1), M.lid, T2.x, T2.y0 + T2.h + 0.04, T2.z));
  g.add(mk(CY(0.08, 0.12), M.white, -1.2, 4.6, -1.0));
}
{
  const g = makePart('nivel2', [-2.6, 2.4, -1.4]);
  g.add(mk(CY(0.025, 1.95), M.steel, -2.2, 5.93, -1.3));
  g.add(mk(BX(0.18, 0.1, 0.18), M.black, -2.2, 6.95, -1.3));
  floatMesh = mk(CY(0.11, 0.22), M.eco, -2.2, 6.0, -1.3); g.add(floatMesh);
}
{
  const g = makePart('temp', [-2.0, 2.4, 1.2]);
  g.add(mk(CY(0.045, 1.5), M.steel, -1.9, 6.2, -0.1));
  g.add(mk(CY(0.07, 0.12), M.black, -1.9, 6.98, -0.1));
}

/* ===== Bomba secundaria ===== */
{ const g = makePart('bomba2', [0, -0.15, -3.0]); buildPump('bomba2', g, -1.2, 0.42, -1.0, 1, 0.34, 0.17, 0.55, true, -1); }

/* ===== Cámara UV ===== */
let uvWindow, uvLight;
{
  const g = makePart('uv', [-3.0, 0, -0.8]);
  g.add(mk(CY(0.28, 2.5), M.steel, -2.25, 2.2, -1.0));
  g.add(mk(CY(0.3, 0.12), M.dark, -2.25, 0.96, -1.0));
  g.add(mk(CY(0.3, 0.12), M.dark, -2.25, 3.44, -1.0));
  g.add(mk(CY(0.12, 0.3), M.black, -2.25, 3.65, -1.0));
  const win = new THREE.MeshStandardMaterial({ color: 0x3a2b66, emissive: 0x6a3cff, emissiveIntensity: 0.05, roughness: 0.2 });
  uvWindow = mk(BX(0.1, 1.8, 0.04), win, -2.25, 2.2, -0.72); uvWindow.userData.noGlow = true; g.add(uvWindow);
  for (const y of [1.4, 3.0]) g.add(mk(BX(0.12, 0.12, 0.66), M.alu, -2.25, y, -1.55));
  for (const y of [1.1, 3.3]) { const b = mk(CY(0.05, 0.16), M.white, -1.91, y, -1.0); b.rotation.z = Math.PI / 2; g.add(b); }
  g.add(mk(BX(0.42, 0.3, 0.32), M.black, -2.25, 0.33, -1.55));
  uvLight = new THREE.PointLight(0x8a5cff, 0, 4.5, 1.2); uvLight.position.set(-2.25, 2.2, -0.4); scene.add(uvLight);
}

/* ===== Sensor de flujo ===== */
let rotor;
{
  const g = makePart('flujo', [-0.8, 0.2, 2.6]);
  const body = mk(CY(0.13, 0.44), M.black, -1.2, 3.95, 1.3); body.rotation.z = Math.PI / 2; g.add(body);
  for (const x of [-1.45, -0.95]) { const t = mk(CY(0.075, 0.08), M.dark, x, 3.95, 1.3); t.rotation.z = Math.PI / 2; g.add(t); }
  const dome = mk(CY(0.12, 0.1), clear(0xd6eef5, 0.4), -1.2, 4.12, 1.3); g.add(dome);
  rotor = new THREE.Group(); rotor.position.set(-1.2, 4.12, 1.3);
  for (let i = 0; i < 3; i++) { const b = mk(BX(0.2, 0.05, 0.035), M.eco); b.rotation.y = i * Math.PI / 3; rotor.add(b); }
  g.add(rotor);
  g.add(mk(BX(0.12, 0.06, 0.08), M.red, -1.2, 4.0, 1.46));
}

/* ===== Electroválvula ===== */
let plunger, valveLed;
{
  const g = makePart('valvula', [0.3, 0.5, 3.0]);
  g.add(mk(BX(0.4, 0.22, 0.26), M.brass, -0.6, 3.95, 1.3));
  for (const x of [-0.84, -0.36]) { const p = mk(CY(0.07, 0.1), M.brass, x, 3.95, 1.3); p.rotation.z = Math.PI / 2; g.add(p); }
  g.add(mk(BX(0.26, 0.3, 0.26), M.black, -0.6, 4.21, 1.3));
  plunger = mk(CY(0.05, 0.08), M.steel, -0.6, 4.4, 1.3); g.add(plunger);
  valveLed = mk(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5a1f1f }), -0.6, 4.24, 1.44); g.add(valveLed);
}

/* ===== Boquilla y bandeja ===== */
{
  const g = makePart('boquilla', [0, -0.3, 3.6]);
  g.add(mk(CY(0.05, 0.24, 24, 0.08), M.steel, -0.2, 3.38, 1.3));
  g.add(mk(CY(0.16, 0.12), M.steel, -0.2, 3.56, 1.3));
  g.add(mk(BX(1.6, 0.24, 1.6), M.steel, -0.2, 0.3, 1.3));
  for (let i = 0; i < 9; i++) g.add(mk(BX(1.5, 0.03, 0.05), M.dark, -0.2, 0.43, 0.62 + i * 0.17));
  const drain = new THREE.Mesh(new THREE.TubeGeometry(roundedPath([[-0.2, 0.25, 0.5], [-0.2, 0.25, -0.3], [0.6, 0.25, -1.2], [0.6, 0.25, -2.6]], 0.2), 40, 0.06, 8), M.dark);
  drain.castShadow = true; g.add(drain);
}

/* ===== Electrónica ===== */
const relayLeds = [];
let espAntenna;
{
  const g = makePart('caja', [2.3, -0.4, -0.4]);
  const wall = mk(new THREE.PlaneGeometry(4.0, 3.3), clear(0xbfe0ea, 0.18), 1.05, 6.3, 0); wall.rotation.y = Math.PI / 2; wall.userData.pickThrough = true; wall.renderOrder = 5; g.add(wall);
  const bgeo = BX(1.3, 1.2, 1.9);
  const box = mk(bgeo, M.ipbox, 1.9, 5.25, -0.8); box.userData.pickThrough = true; box.renderOrder = 5; g.add(box);
  g.add(edges(bgeo, 1.9, 5.25, -0.8, 0x7d8d93, 0.9));
  for (const z of [-1.2, -0.85, -0.5, -0.15, 0.0]) { const gl = mk(CY(0.05, 0.08), M.black, 1.23, 5.0, z); gl.rotation.z = Math.PI / 2; g.add(gl); }
  const front = mk(new THREE.PlaneGeometry(1.6, 3.3), M.smoked, 1.9, 6.3, 1.92); front.userData.pickThrough = true; front.renderOrder = 5; g.add(front);
}
{
  const g = makePart('fuente', [3.0, -0.3, -1.4]);
  g.add(mk(BX(1.0, 0.38, 0.6), M.psu, 1.9, 4.86, -1.35));
  for (let i = 0; i < 6; i++) g.add(mk(BX(0.05, 0.2, 0.01), M.dark, 1.55 + i * 0.12, 4.88, -1.04));
  g.add(mk(BX(0.34, 0.04, 0.22), M.pcbBlue, 1.65, 5.07, -1.35));
  g.add(mk(BX(0.08, 0.08, 0.08), M.blueCap, 1.6, 5.13, -1.3));
}
{
  const g = makePart('reles', [2.6, 0.1, 0.6]);
  g.add(mk(BX(0.98, 0.04, 0.44), M.pcbBlue, 1.9, 4.69, -0.4));
  for (let i = 0; i < 4; i++) {
    const x = 1.56 + i * 0.23;
    g.add(mk(BX(0.18, 0.16, 0.2), M.relay, x, 4.79, -0.45));
    g.add(mk(BX(0.18, 0.08, 0.08), M.term, x, 4.75, -0.6));
    const led = mk(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4a1515 }), x, 4.73, -0.22);
    g.add(led); relayLeds.push(led);
  }
  // Relé de estado sólido (SSR) para el compresor de 110 V AC
  g.add(mk(BX(0.36, 0.14, 0.24), M.white, 1.9, 4.74, -0.02));
  g.add(mk(BX(0.38, 0.04, 0.26), M.alu, 1.9, 4.66, -0.02));
  const ssrLed = mk(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: 0x163842 }), 1.9, 4.82, 0.05);
  g.add(ssrLed); relayLeds.push(ssrLed);
}
{
  const g = makePart('proteccion', [3.0, 1.0, -2.0]);
  g.add(mk(BX(0.36, 0.5, 0.26), M.white, 2.42, 6.6, -1.75));
  g.add(mk(BX(0.1, 0.14, 0.06), M.black, 2.42, 6.68, -1.6));
  g.add(mk(CY(0.05, 0.14), M.red, 2.42, 6.45, -1.6).rotateX(Math.PI / 2));
}
let screenMesh;
{
  const g = makePart('pantalla', [1.2, 0.6, 3.2]);
  g.add(mk(BX(1.08, 0.82, 0.05), M.pcbYellow, 1.9, 6.95, 1.955));
  g.add(mk(BX(0.98, 0.76, 0.02), M.black, 1.9, 6.95, 1.985));
  espAntenna = mk(BX(0.2, 0.06, 0.03), M.steel, 2.3, 7.33, 1.95); g.add(espAntenna);
}

/* ===== Pantalla del dispensador (canvas 640×480 = 320×240 ×2) ===== */
const SCR = canvasTex(640, 480);
const sx = SCR.ctx;
screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.675), new THREE.MeshBasicMaterial({ map: SCR.tex, toneMapped: false }));
screenMesh.position.set(1.9, 6.95, 1.998); parts.pantalla.group.add(screenMesh);
$('#scrHost').appendChild(SCR.cv);

/* ===== Vinilo / infografía ===== */
{
  const g = makePart('vinilo', [1.6, 2.4, 2.6]);
  const v = canvasTex(360, 720);
  const paintVinyl = () => { const c = v.ctx;
  const grd = c.createLinearGradient(0, 0, 0, 720); grd.addColorStop(0, '#0c3346'); grd.addColorStop(1, '#0d4a5e');
  c.fillStyle = grd; c.fillRect(0, 0, 360, 720);
  c.fillStyle = '#38c1d7'; c.font = '800 44px "Baloo 2", system-ui'; c.fillText(CONFIG.proyecto.nombre, 26, 70);
  c.fillStyle = '#ffffff'; c.font = '700 25px "Baloo 2", system-ui';
  wrapText(c, 'Cada vez que reutilizas tu botella en AquaVida contribuyes a reducir los residuos plásticos generados en el campus.', 26, 130, 310, 31);
  c.fillStyle = '#ffd36a'; c.font = '800 76px "Baloo 2", system-ui'; c.fillText('91 %', 26, 400);
  c.fillStyle = '#d7eef3'; c.font = '600 21px "Baloo 2", system-ui';
  wrapText(c, 'del plástico en RD no se recicla. 1 recarga de 500 mL = 1 botella menos.', 26, 440, 310, 26);
  const steps = ['Coloca tu termo sin tocar la boquilla', 'Elige tu volumen y escanea el QR', 'Cierra tu envase y evita derrames'];
  steps.forEach((s, i) => {
    const y = 560 + i * 52; c.fillStyle = '#4cc68c'; c.beginPath(); c.arc(42, y, 16, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0c3346'; c.font = '800 20px "Baloo 2", system-ui'; c.textAlign = 'center'; c.fillText(String(i + 1), 42, y + 7); c.textAlign = 'left';
    c.fillStyle = '#ffffff'; c.font = '600 18px "Baloo 2", system-ui'; c.fillText(s, 68, y + 6);
  });
  v.tex.needsUpdate = true; };
  paintVinyl(); repaintStatic.push(paintVinyl);
  const vin = mk(new THREE.PlaneGeometry(1.7, 3.4), new THREE.MeshBasicMaterial({ map: v.tex, toneMapped: false }), 1.85, 9.95, 1.99);
  g.add(vin);
}

/* ===== Celular (app / PWA) ===== */
const PH = canvasTex(300, 600);
const px = PH.ctx;
let phoneGroup;
{
  const g = makePart('celular', [1.6, 0, 1.6]);
  phoneGroup = new THREE.Group(); phoneGroup.position.set(3.95, 6.9, 3.6); phoneGroup.rotation.set(-0.05, -0.5, 0);
  phoneGroup.add(mk(BX(0.84, 1.66, 0.08), M.black));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.52), new THREE.MeshBasicMaterial({ map: PH.tex, toneMapped: false }));
  scr.position.z = 0.042; phoneGroup.add(scr);
  phoneGroup.scale.setScalar(0.001); g.add(phoneGroup);
  parts.celular.visible = () => S.phoneOn;
  parts.celular.anchorFixed = new THREE.Vector3(3.95, 7.85, 3.6);
}
$('#phoneHost').appendChild(PH.cv);

/* ===== Servidor (nube) ===== */
const CLOUD = new THREE.Vector3(1.2, 14.6, 0.2);
{
  const g = makePart('servidor');
  const cl = canvasTex(320, 170);
  const paintCloud = () => { const c = cl.ctx; c.clearRect(0, 0, 320, 170);
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(100, 95, 50, 0, Math.PI * 2); c.arc(165, 70, 62, 0, Math.PI * 2); c.arc(228, 98, 46, 0, Math.PI * 2); c.fill();
  c.fillRect(100, 95, 130, 50);
  c.fillStyle = '#0c3346'; c.font = '800 26px "Baloo 2", system-ui'; c.textAlign = 'center'; c.fillText('Servidor', 165, 100);
  c.font = '600 17px "Baloo 2", system-ui'; c.fillStyle = '#0a8ea5'; c.fillText('API + base de datos', 165, 126); cl.tex.needsUpdate = true; };
  paintCloud(); repaintStatic.push(paintCloud);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cl.tex, transparent: true, toneMapped: false }));
  sp.position.copy(CLOUD); sp.scale.set(3.2, 1.7, 1); g.add(sp);
  parts.servidor.anchorFixed = CLOUD.clone().add(new THREE.Vector3(0, 1.0, 0));
}

/* ===== Proveedor de agua (recibe el aviso de nivel bajo) ===== */
const SUPPLIER = new THREE.Vector3(5.0, 13.9, 0.2);
// estado: '' (sin aviso) · 'enviado' · 'confirmado' · 'reabastecido'
const SUP = { estado: '', llega: 0, paint: null };
{
  const g = makePart('proveedor');
  const cv = canvasTex(300, 190);
  SUP.paint = () => {
    const c = cv.ctx; c.clearRect(0, 0, 300, 190);
    const col = { enviado: '#f2a516', confirmado: '#22a565', en_sitio: '#1d6fb8', reabastecido: '#0a8ea5' }[SUP.estado] || '#9fb3bb';
    // tarjeta
    c.fillStyle = '#ffffff'; c.strokeStyle = col; c.lineWidth = 6;
    c.beginPath(); c.roundRect(6, 6, 288, 178, 22); c.fill(); c.stroke();
    // camión
    c.save(); c.translate(26, 34); c.fillStyle = col;
    c.beginPath(); c.roundRect(0, 6, 64, 38, 6); c.fill();
    c.beginPath(); c.moveTo(66, 16); c.lineTo(88, 16); c.lineTo(100, 32); c.lineTo(100, 44); c.lineTo(66, 44); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(74, 21, 14, 10);
    c.fillStyle = '#0c3346'; for (const x of [16, 82]) { c.beginPath(); c.arc(x, 48, 9, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(32, 14); c.bezierCurveTo(26, 22, 24, 26, 24, 30); c.arc(32, 30, 8, Math.PI, 0, true); c.bezierCurveTo(40, 26, 38, 22, 32, 14); c.fill();
    c.restore();
    c.textAlign = 'left'; c.fillStyle = '#0c3346'; c.font = '800 25px "Baloo 2", system-ui'; c.fillText('Proveedor', 140, 56);
    c.font = '600 15px "Baloo 2", system-ui'; c.fillStyle = '#4d7180'; c.fillText('WhatsApp + correo', 140, 78);
    const mm = `${Math.floor(SUP.llega / 60)}:${String(SUP.llega % 60).padStart(2, '0')}`;
    const txt = { enviado: 'Aviso recibido', confirmado: SUP.llega ? `En camino · ${mm}` : 'En camino', en_sitio: 'Rellenando', reabastecido: 'Depósito lleno' }[SUP.estado] || 'Sin avisos';
    c.fillStyle = col; c.beginPath(); c.roundRect(24, 116, 252, 46, 23); c.fill();
    c.fillStyle = '#ffffff'; c.font = '800 21px "Baloo 2", system-ui'; c.textAlign = 'center'; c.fillText(txt, 150, 146);
    cv.tex.needsUpdate = true;
  };
  SUP.paint(); repaintStatic.push(SUP.paint);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cv.tex, transparent: true, toneMapped: false }));
  sp.position.copy(SUPPLIER); sp.scale.set(2.6, 1.65, 1); g.add(sp);
  parts.proveedor.anchorFixed = SUPPLIER.clone().add(new THREE.Vector3(0, 1.0, 0));
}

/* ===== Visita del proveedor: camión cisterna, repartidor y manguera =====
   Llega el camión → baja el repartidor → camina con la manguera → la conecta en la toma de llenado →
   el depósito principal se llena (el nivel lo da el sensor) → desconecta → vuelve al camión → se va.
   Las fases duran ~12 s hasta conectar, lo mismo que espera el servidor antes de empezar a llenar. */
const TRUCK_Z = 7.4, TRUCK_PARK = -15.5, TRUCK_IN = -70, TRUCK_OUT = -78; // sale en reversa por el carril de servicio
const VIS = { fase: '', t: 0, salir: false, curveKey: '', curve: null };
const truck = new THREE.Group(); truck.visible = false; truck.position.set(TRUCK_IN, 0, TRUCK_Z); scene.add(truck);
const truckWheels = [];
const person = new THREE.Group(); person.visible = false; scene.add(person);
const PB = {};
{
  const white = std(0xf5f7f8, 0.1, 0.45), blue = std(0x1d6fb8, 0.15, 0.45), tankMat = std(0xdfe7ea, 0.75, 0.28);
  const glass = std(0x1b3a4f, 0.3, 0.15), tire = std(0x15191b, 0, 0.9), rimM = std(0xbfc6ca, 0.8, 0.3);
  truck.add(mk(BX(15.6, 0.7, 5.0), M.dark, -0.6, 1.95, 0));                         // chasis
  truck.add(mk(BX(4.4, 4.8, 5.6), white, 5.3, 4.65, 0));                            // cabina (frente = +x)
  truck.add(mk(BX(0.12, 2.0, 4.9), glass, 7.52, 5.6, 0));                           // parabrisas
  for (const z of [-2.81, 2.81]) truck.add(mk(BX(2.4, 1.7, 0.08), glass, 5.7, 5.7, z));
  truck.add(mk(BX(4.42, 0.55, 5.62), blue, 5.3, 3.0, 0));                           // franja azul
  truck.add(mk(BX(0.5, 0.25, 2.6), std(0xff9f1a, 0.1, 0.4, { emissive: 0xff8a00, emissiveIntensity: 0.7 }), 5.3, 7.2, 0)); // baliza
  for (const z of [-1.9, 1.9]) truck.add(mk(BX(0.15, 0.5, 0.9), std(0xfff4c2, 0, 0.3, { emissive: 0xfff0b0, emissiveIntensity: 0.9 }), 7.56, 3.4, z));
  truck.add(mk(BX(0.35, 0.6, 5.4), M.dark, 7.62, 2.4, 0));                          // parachoques
  const tk = mk(CY(2.35, 9.4, 32), tankMat, -2.6, 4.75, 0); tk.rotation.z = Math.PI / 2; truck.add(tk); // cisterna
  for (const x of [-7.3, 2.1]) { const m = mk(CY(2.37, 0.25, 32), blue, x, 4.75, 0); m.rotation.z = Math.PI / 2; truck.add(m); }
  for (const x of [-5.6, 0.4]) { const m = mk(CY(2.43, 0.35, 32), blue, x, 4.75, 0); m.rotation.z = Math.PI / 2; truck.add(m); }
  truck.add(mk(BX(1.6, 0.45, 1.2), M.dark, -2.6, 7.2, 0));                          // escotilla
  const reel = mk(CY(0.9, 0.55, 20), M.dark, -4.6, 2.95, -2.6); reel.rotation.x = Math.PI / 2; truck.add(reel); // carrete de manguera
  // Rótulo en el costado que mira al dispensador
  const cv = canvasTex(560, 170);
  const paint = () => { const c = cv.ctx; c.clearRect(0, 0, 560, 170);
    c.fillStyle = '#1d6fb8'; c.beginPath(); c.moveTo(56, 22); c.bezierCurveTo(84, 58, 92, 76, 92, 92); c.arc(56, 92, 36, 0, Math.PI); c.bezierCurveTo(20, 76, 28, 58, 56, 22); c.fill();
    c.font = '800 66px "Baloo 2", system-ui'; c.fillText('Agua Clara', 112, 92);
    c.font = '600 30px "Baloo 2", system-ui'; c.fillStyle = '#0c3346'; c.fillText('Agua potable · reabastecimiento', 114, 138); cv.tex.needsUpdate = true; };
  paint(); repaintStatic.push(paint);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.0), new THREE.MeshBasicMaterial({ map: cv.tex, transparent: true, toneMapped: false }));
  sign.position.set(-2.6, 4.9, -2.42); sign.rotation.y = Math.PI; truck.add(sign);
  // Ruedas (giran según la distancia recorrida)
  for (const x of [5.0, -3.4, -5.4]) for (const z of [-2.45, 2.45]) {
    const piv = new THREE.Group(); piv.position.set(x, 1.3, z);
    const w = mk(CY(1.3, 0.8, 24), tire); w.rotation.x = Math.PI / 2; piv.add(w);
    const r = mk(CY(0.6, 0.84, 16), rimM); r.rotation.x = Math.PI / 2; piv.add(r);
    piv.add(mk(BX(0.25, 1.0, 0.86), rimM));                                          // radio: se nota el giro
    truck.add(piv); truckWheels.push(piv);
  }
  // Repartidor (mira hacia +x; derecha = +z). Piernas y brazos con pivote para caminar y alcanzar la toma.
  const skin = std(0xc98b5e, 0, 0.7), shirt = std(0x1d6fb8, 0, 0.7), pants = std(0x2b3640, 0, 0.8), boot = std(0x1c1f22, 0, 0.8);
  const vest = std(0xd4f53a, 0, 0.5, { emissive: 0x5a6a00, emissiveIntensity: 0.25 });
  for (const z of [-0.42, 0.42]) {
    const hip = new THREE.Group(); hip.position.set(0, 4.2, z);
    hip.add(mk(BX(0.62, 3.9, 0.62), pants, 0, -1.95, 0)); hip.add(mk(BX(1.05, 0.4, 0.72), boot, 0.18, -3.95, 0));
    person.add(hip); PB[z < 0 ? 'legL' : 'legR'] = hip;
  }
  person.add(mk(BX(1.25, 3.2, 1.9), shirt, 0, 5.8, 0));
  person.add(mk(BX(1.32, 1.0, 1.96), vest, 0, 6.3, 0));                              // chaleco reflectivo
  person.add(mk(BX(0.5, 0.4, 0.5), skin, 0, 7.55, 0));
  person.add(mk(new THREE.SphereGeometry(0.62, 20, 16), skin, 0, 8.25, 0));
  person.add(mk(new THREE.SphereGeometry(0.66, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), shirt, 0, 8.42, 0)); // gorra
  person.add(mk(BX(0.75, 0.1, 0.95), shirt, 0.62, 8.46, 0));                         // visera
  for (const z of [-1.1, 1.1]) {
    const sh = new THREE.Group(); sh.position.set(0, 7.1, z);
    sh.add(mk(BX(0.46, 3.0, 0.46), shirt, 0, -1.5, 0)); sh.add(mk(new THREE.SphereGeometry(0.3, 12, 10), skin, 0, -3.1, 0));
    person.add(sh); PB[z < 0 ? 'armL' : 'armR'] = sh;
  }
}
const hoseMat = std(0x0f3550, 0.15, 0.55);
let hoseMesh = null;
const nozzle = mk(CY(0.17, 0.6, 14), M.brass); nozzle.visible = false; scene.add(nozzle);
const flowDots = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7fdcff, toneMapped: false })); m.visible = false; scene.add(m); return m; });
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function moveTruck(x) {
  const d = x - truck.position.x; truck.position.x = x;
  for (const w of truckWheels) w.rotation.z -= d / 1.3;
}
function handPos(out) { person.updateMatrixWorld(true); return PB.armR.localToWorld(out.set(0, -3.1, 0)); }
function aimArm(arm, target, k) {   // el brazo (cuelga hacia -y) apunta a un punto del mundo
  const local = person.worldToLocal(target.clone()).sub(arm.position).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), local);
  arm.quaternion.slerp(q, k);
}
function setHose(end) {
  const reel = truck.localToWorld(tmpA.set(-4.6, 2.95, -2.95)).clone();
  const key = `${reel.x.toFixed(2)},${end.x.toFixed(2)},${end.y.toFixed(2)},${end.z.toFixed(2)}`;
  if (key === VIS.curveKey) return; VIS.curveKey = key;
  const foot = new THREE.Vector3(end.x - 1.4, 0.22, end.z + 1.3);
  const pts = [reel, new THREE.Vector3(reel.x + 0.5, 0.22, reel.z - 1.3), reel.clone().lerp(foot, 0.5).setY(0.22), foot,
    new THREE.Vector3(end.x - 0.8, Math.max(0.5, end.y * 0.5), end.z + 0.6), end.clone()];
  VIS.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  if (hoseMesh) { scene.remove(hoseMesh); hoseMesh.geometry.dispose(); }
  hoseMesh = new THREE.Mesh(new THREE.TubeGeometry(VIS.curve, 72, 0.14, 8, false), hoseMat); hoseMesh.castShadow = true; scene.add(hoseMesh);
  nozzle.visible = true; nozzle.position.copy(end);
  const t = VIS.curve.getTangentAt(1); nozzle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
}
function hideHose() { if (hoseMesh) { scene.remove(hoseMesh); hoseMesh.geometry.dispose(); hoseMesh = null; } nozzle.visible = false; VIS.curveKey = ''; flowDots.forEach((m) => { m.visible = false; }); }
const SPOT = new THREE.Vector3(-6.2, 0, 1.0);
const doorPos = () => new THREE.Vector3(truck.position.x + 5.0, 0, TRUCK_Z - 3.5);
const DUR = { llega: 6, baja: 0.8, camina: 3.6, conecta: 1.6, desconecta: 1.4, regresa: 3.6, sube: 0.6, sale: 6 };
// Cada fase guarda su hora de inicio: la animación va con el reloj (aunque el equipo dibuje pocos cuadros
// o la pestaña haya estado oculta) y queda alineada con la hora de llegada que da el servidor.
function faseVis(f, t0 = performance.now()) { VIS.fase = f; VIS.t0 = t0; VIS.t = (performance.now() - t0) / 1000; }
function placePerson(from, to, k, walking) {
  person.position.copy(from).lerp(to, k);
  const dir = tmpB.copy(to).sub(from);
  if (dir.lengthSq() > 1e-4) person.rotation.y = Math.atan2(-dir.z, dir.x);
  const sw = walking ? Math.sin(VIS.t * 7.5) * 0.55 : 0;
  PB.legL.rotation.z = sw; PB.legR.rotation.z = -sw;
  PB.armL.rotation.set(0, 0, -sw * 0.8); if (!VIS.holding) PB.armR.rotation.set(0, 0, sw * 0.8);
}
// Empieza la visita (o la retoma si la página se abrió con el proveedor ya llenando)
function startVisita(yaLlenando, llegoHaceS = 0) {
  VIS.salir = false; truck.visible = true;
  if (yaLlenando || llegoHaceS >= 12) {
    moveTruck(TRUCK_PARK); person.visible = true; person.position.copy(SPOT); person.rotation.y = 0;
    VIS.holding = true; aimArm(PB.armR, INLET, 1); setHose(INLET); faseVis('llena');
  } else { moveTruck(TRUCK_IN); faseVis('llega', performance.now() - Math.max(0, llegoHaceS) * 1000); }
  if (!S.running && !S.manual) camTo('abasto');
}
function updateVisita() {
  // avanza las fases que ya terminaron según el reloj (varias por cuadro si hace falta)
  for (let i = 0; i < 9 && VIS.fase; i++) {
    const antes = VIS.fase, t0 = VIS.t0;
    VIS.t = (performance.now() - VIS.t0) / 1000 * (VIS.rate || 1); // rate > 1: visita en modo rápido
    pasoVisita();
    if (VIS.fase === antes) break;
    // la siguiente fase empieza donde terminó la anterior (si la anterior no tenía duración fija, empieza ahora)
    VIS.t0 = DUR[antes] ? Math.min(performance.now(), t0 + DUR[antes] * 1000 / (VIS.rate || 1)) : performance.now();
  }
}
function pasoVisita() {
  const dt = 0.3; const k = (d) => Math.min(1, VIS.t / d); const io = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  switch (VIS.fase) {
    case 'llega': moveTruck(TRUCK_IN + (TRUCK_PARK - TRUCK_IN) * (1 - (1 - k(DUR.llega)) ** 3)); if (k(DUR.llega) >= 1) faseVis('baja'); break;
    case 'baja':
      person.visible = true; VIS.holding = false; placePerson(doorPos(), SPOT, 0, false); setHose(handPos(tmpA).clone());
      if (k(DUR.baja) >= 1) faseVis('camina'); break;
    case 'camina':
      placePerson(doorPos(), SPOT, io(k(DUR.camina)), true); setHose(handPos(tmpA).clone());
      if (k(DUR.camina) >= 1) { person.rotation.y = 0; faseVis(VIS.salir ? 'regresa' : 'conecta'); } break;
    case 'conecta': {
      VIS.holding = true; placePerson(SPOT, SPOT, 0, false); aimArm(PB.armR, INLET, Math.min(1, dt * 5));
      const e = io(k(DUR.conecta)); setHose(handPos(tmpA).clone().lerp(INLET, e));
      if (k(DUR.conecta) >= 1) faseVis(VIS.salir ? 'desconecta' : 'llena'); break;
    }
    case 'llena':
      aimArm(PB.armR, INLET, 1); setHose(INLET);
      // el agua viaja por la manguera mientras el depósito se llena
      flowDots.forEach((m, i) => { m.visible = !!VIS.curve; if (VIS.curve) m.position.copy(VIS.curve.getPointAt((VIS.t * 0.55 + i / flowDots.length) % 1)); });
      if (VIS.salir) { flowDots.forEach((m) => { m.visible = false; }); faseVis('desconecta'); }
      break;
    case 'desconecta': {
      const e = io(k(DUR.desconecta)); PB.armR.quaternion.slerp(new THREE.Quaternion(), Math.min(1, dt * 4));
      setHose(INLET.clone().lerp(handPos(tmpA), e));
      if (k(DUR.desconecta) >= 1) { VIS.holding = false; faseVis('regresa'); } break;
    }
    case 'regresa': placePerson(SPOT, doorPos(), io(k(DUR.regresa)), true); setHose(handPos(tmpA).clone()); if (k(DUR.regresa) >= 1) faseVis('sube'); break;
    case 'sube': person.visible = false; hideHose(); if (k(DUR.sube) >= 1) faseVis('sale'); break;
    case 'sale': {
      const e = k(DUR.sale) ** 2; moveTruck(TRUCK_PARK + (TRUCK_OUT - TRUCK_PARK) * e);
      if (k(DUR.sale) >= 1) { truck.visible = false; faseVis(''); if (!S.running && !S.manual) camTo('general'); }
      break;
    }
  }
}
// Sincroniza la animación con la visita del proveedor (plataforma, demo o simulación local)
function verVisita(a, llenando) {
  const enSitio = !!(a && a.estado === 'en_sitio');
  if (enSitio && !VIS.fase) startVisita(!a.conectando && !!llenando, a.llego ? (Date.now() - a.llego) / 1000 : 0);
  else if (!enSitio && VIS.fase && !VIS.salir && !['regresa', 'sube', 'sale'].includes(VIS.fase)) VIS.salir = true;
}

/* ===== Sistema de enfriamiento (acoplado al depósito secundario) ===== */
const coldPartIds = ['compresor', 'condensador', 'deposito_refrig', 'valvula_exp', 'evaporador', 'tuberias_cobre'];
let compBodyGroup, condFan, txvLed, evapMesh, cuPipesGroup;

// 1) Compresor hermético
{
  const g = makePart('compresor', [2.6, -0.4, -1.6]);
  const body = new THREE.Group(); g.add(body);
  g.add(mk(BX(1.05, 0.06, 0.92), M.dark, 1.45, 0.21, -1.05));
  for (const dx of [-0.4, 0.4]) for (const dz of [-0.34, 0.34]) {
    g.add(mk(CY(0.065, 0.07, 14), M.black, 1.45 + dx, 0.26, -1.05 + dz));
  }
  body.add(mk(CY(0.42, 0.72, 32), M.compBody, 1.45, 0.76, -1.05));
  const domeTop = mk(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.compBody, 1.45, 1.12, -1.05);
  domeTop.scale.y = 0.55; body.add(domeTop);
  const domeBot = mk(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.compBody, 1.45, 0.40, -1.05);
  domeBot.scale.y = 0.45; body.add(domeBot);
  body.add(mk(BX(0.18, 0.34, 0.26), M.black, 1.00, 0.72, -0.88));
  const suc = mk(CY(0.055, 0.16, 16), M.copper, 1.12, 1.15, -0.78); suc.rotation.z = Math.PI / 2; body.add(suc);
  const dis = mk(CY(0.045, 0.18, 16), M.copper, 1.88, 1.05, -0.95); dis.rotation.z = Math.PI / 2; body.add(dis);
  compBodyGroup = body;
}

// 2) Condensador aleteado + ventilador axial
{
  const g = makePart('condensador', [3.6, 0.0, 0.2]);
  g.add(mk(BX(0.24, 0.08, 2.02), M.dark, 2.38, 0.80, -0.15));
  g.add(mk(BX(0.24, 0.08, 2.02), M.dark, 2.38, 2.90, -0.15));
  g.add(mk(BX(0.24, 2.18, 0.08), M.dark, 2.38, 1.85, -1.14));
  g.add(mk(BX(0.24, 2.18, 0.08), M.dark, 2.38, 1.85, 0.84));
  for (let i = 0; i < 20; i++) {
    g.add(mk(BX(0.20, 2.02, 0.015), M.alu, 2.38, 1.85, -1.05 + i * 0.095));
  }
  for (let j = 0; j < 8; j++) {
    const y = 0.96 + j * 0.252;
    const tube = mk(CY(0.032, 1.96, 12), M.copper, 2.38, y, -0.15);
    tube.rotation.x = Math.PI / 2; g.add(tube);
    if (j < 7) {
      const zU = j % 2 === 0 ? 0.84 : -1.14;
      const u = mk(new THREE.TorusGeometry(0.126, 0.032, 10, 16, Math.PI), M.copper, 2.38, y + 0.126, zU);
      u.rotation.y = j % 2 === 0 ? Math.PI / 2 : -Math.PI / 2; g.add(u);
    }
  }
  const shroud = mk(new THREE.TorusGeometry(0.68, 0.04, 10, 32), M.dark, 2.18, 1.85, -0.15);
  shroud.rotation.y = Math.PI / 2; g.add(shroud);
  condFan = new THREE.Group(); condFan.position.set(2.16, 1.85, -0.15);
  condFan.add(mk(CY(0.14, 0.12, 20), M.black).rotateZ(Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const piv = new THREE.Group(); piv.rotation.x = i * (Math.PI * 2 / 5);
    const blade = mk(BX(0.025, 0.52, 0.16), M.steel, 0, 0.34, 0);
    blade.rotation.y = 0.38; piv.add(blade); condFan.add(piv);
  }
  g.add(condFan);
}

// 3) Depósito de refrigerante (recibidor) + manómetro + filtro secador
{
  const g = makePart('deposito_refrig', [2.2, -0.3, 2.4]);
  g.add(mk(CY(0.32, 0.08, 28), M.dark, 1.42, 0.22, 0.95));
  g.add(mk(CY(0.28, 1.24, 32), M.receiver, 1.42, 0.98, 0.95));
  const capT = mk(new THREE.SphereGeometry(0.28, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.receiver, 1.42, 1.60, 0.95);
  capT.scale.y = 0.65; g.add(capT);
  const capB = mk(new THREE.SphereGeometry(0.28, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.receiver, 1.42, 0.36, 0.95);
  capB.scale.y = 0.65; g.add(capB);
  g.add(mk(CY(0.06, 0.18, 16), M.brass, 1.42, 1.85, 0.95));
  g.add(mk(BX(0.22, 0.08, 0.10), M.brass, 1.42, 1.88, 0.95));
  const mg = canvasTex(128, 128);
  {
    const c = mg.ctx; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#0c3346'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = '#c23b3b'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 44, -0.5, 0.7); c.stroke();
    c.strokeStyle = '#0a8ea5'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 44, Math.PI * 0.75, -0.5); c.stroke();
    c.strokeStyle = '#1c2124'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(94, 38); c.stroke();
    c.fillStyle = '#1c2124'; c.beginPath(); c.arc(64, 64, 6, 0, Math.PI * 2); c.fill();
    c.font = '700 18px sans-serif'; c.textAlign = 'center'; c.fillText('PSI', 64, 102);
    mg.tex.needsUpdate = true;
  }
  const gaugeCase = mk(CY(0.11, 0.05, 24), M.steel, 1.42, 1.72, 1.24); gaugeCase.rotation.x = Math.PI / 2; g.add(gaugeCase);
  g.add(mk(new THREE.CircleGeometry(0.095, 24), new THREE.MeshBasicMaterial({ map: mg.tex, toneMapped: false }), 1.42, 1.72, 1.268));
  g.add(mk(CY(0.045, 0.10, 14), M.brass, 1.12, 1.92, 0.95));
  g.add(mk(new THREE.SphereGeometry(0.032, 12, 10), new THREE.MeshBasicMaterial({ color: 0x39e58c }), 1.12, 1.92, 0.99));
  g.add(mk(CY(0.085, 0.36, 20), M.copper, 1.12, 2.26, 0.95));
  g.add(mk(CY(0.045, 0.08, 14), M.brass, 1.12, 2.46, 0.95));
}

// 4) Válvula de expansión termostática (TXV) + bulbo sensor
{
  const g = makePart('valvula_exp', [0.5, 0.7, 2.6]);
  g.add(mk(BX(0.08, 0.56, 0.08), M.alu, -0.25, 4.93, 0.55));
  g.add(mk(BX(0.24, 0.24, 0.22), M.brass, -0.25, 5.25, 0.55));
  g.add(mk(CY(0.065, 0.10, 6), M.brass, -0.25, 5.09, 0.55));
  const outNut = mk(CY(0.065, 0.10, 6), M.brass, -0.40, 5.25, 0.55); outNut.rotation.z = Math.PI / 2; g.add(outNut);
  g.add(mk(CY(0.05, 0.12, 16), M.steel, -0.25, 5.42, 0.55));
  g.add(mk(CY(0.14, 0.07, 24), M.steel, -0.25, 5.50, 0.55));
  g.add(mk(BX(0.16, 0.18, 0.16), M.black, -0.06, 5.25, 0.55));
  txvLed = mk(new THREE.SphereGeometry(0.028, 12, 8), new THREE.MeshBasicMaterial({ color: 0x1b3a44 }), -0.06, 5.26, 0.64);
  g.add(txvLed);
  const capPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.25, 5.54, 0.55),
    new THREE.Vector3(-0.22, 5.95, 0.62),
    new THREE.Vector3(-0.34, 6.38, 0.50),
    new THREE.Vector3(-0.46, 6.62, 0.35),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(capPath, 32, 0.012, 6, false), M.copper));
  const bulb = mk(CY(0.036, 0.20, 14), M.brass, -0.46, 6.62, 0.35); bulb.rotation.z = Math.PI / 2; g.add(bulb);
  const clamp = mk(CY(0.052, 0.04, 14), M.steel, -0.46, 6.62, 0.35); clamp.rotation.z = Math.PI / 2; g.add(clamp);
}

// 5) Serpentín evaporador externo de cobre enrollado alrededor del depósito secundario (higiénico, sin contacto con el agua)
let evapCurve;
{
  const g = makePart('evaporador', [-2.0, 2.2, -0.6]);
  // Paredes exteriores de tanque2: X in [-2.55, -0.75], Z in [-1.70, +0.30], Y in [4.65, 6.85]
  const bx0 = T2.x - T2.w / 2, bx1 = T2.x + T2.w / 2;
  const bz0 = T2.z - T2.d / 2, bz1 = T2.z + T2.d / 2;
  const R = 0.052; // centro del tubo de cobre (r=0.040) ceñido por fuera sin penetrar el tanque
  const turns = 8, yStart = 4.84, yEnd = 6.62;
  // Puntos de una vuelta completa estrictamente por el exterior con esquinas en arco circular
  const oneTurn = [];
  const addArc = (cx, cz, a0, a1, steps = 4) => {
    for (let s = 0; s <= steps; s++) {
      const a = a0 + (a1 - a0) * (s / steps);
      oneTurn.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
    }
  };
  // Tramo cara derecha (+X) -> esquina trasera derecha -> cara trasera (-Z) -> esquina trasera izquierda
  // -> cara izquierda (-X) -> esquina delantera izquierda -> cara frontal (+Z) -> esquina delantera derecha
  oneTurn.push([bx1 + R, bz1 - 0.12]);
  oneTurn.push([bx1 + R, (bz0 + bz1) / 2]);
  addArc(bx1, bz0, 0, -Math.PI / 2, 4);
  oneTurn.push([(bx0 + bx1) / 2, bz0 - R]);
  addArc(bx0, bz0, -Math.PI / 2, -Math.PI, 4);
  oneTurn.push([bx0 - R, (bz0 + bz1) / 2]);
  addArc(bx0, bz1, Math.PI, Math.PI / 2, 4);
  oneTurn.push([(bx0 + bx1) / 2, bz1 + R]);
  addArc(bx1, bz1, Math.PI / 2, 0, 4);

  const loopPts = [];
  // Entrada inferior externa desde la válvula de expansión (acople lateral exterior)
  loopPts.push(new THREE.Vector3(-0.62, yStart, bz1 + R));
  loopPts.push(new THREE.Vector3(bx1 + R, yStart, bz1 + R * 0.4));
  const totalPts = turns * oneTurn.length;
  let idx = 0;
  for (let tI = 0; tI < turns; tI++) {
    for (let kI = 0; kI < oneTurn.length; kI++) {
      const y = yStart + (idx / totalPts) * (yEnd - yStart);
      loopPts.push(new THREE.Vector3(oneTurn[kI][0], y, oneTurn[kI][1]));
      idx++;
    }
  }
  // Salida superior externa hacia la línea de succión
  loopPts.push(new THREE.Vector3(bx1 + R, yEnd, bz1 + R));
  loopPts.push(new THREE.Vector3(-0.62, yEnd, bz1 + R));

  evapCurve = new THREE.CatmullRomCurve3(loopPts, false, 'centripetal', 0.25);
  evapMesh = new THREE.Mesh(new THREE.TubeGeometry(evapCurve, 440, 0.040, 10, false), M.copperCold.clone());
  evapMesh.castShadow = true; g.add(evapMesh);

  // Flejes / bandas térmicas verticales de aluminio que sujetan el serpentín contra las 4 caras externas del tanque
  const strapH = yEnd - yStart + 0.16, strapY = (yStart + yEnd) / 2;
  for (const sxPos of [T2.x - 0.48, T2.x + 0.48]) {
    g.add(mk(BX(0.08, strapH, 0.025), M.alu, sxPos, strapY, bz1 + R + 0.045));
    g.add(mk(BX(0.08, strapH, 0.025), M.alu, sxPos, strapY, bz0 - R - 0.045));
  }
  for (const szPos of [T2.z - 0.52, T2.z + 0.52]) {
    g.add(mk(BX(0.025, strapH, 0.08), M.alu, bx0 - R - 0.045, strapY, szPos));
    g.add(mk(BX(0.025, strapH, 0.08), M.alu, bx1 + R + 0.045, strapY, szPos));
  }
  // Acoples externos de latón (entrada y salida del serpentín, completamente fuera del depósito)
  for (const py of [yStart, yEnd]) {
    const union = mk(CY(0.062, 0.11, 6), M.brass, -0.62, py, bz1 + R); union.rotation.z = Math.PI / 2; g.add(union);
  }
}

// 6) Tuberías de cobre del circuito frigorífico + aislamiento en succión
cuPipesGroup = makePart('tuberias_cobre');
const cuDefs = [
  { pts: [[1.88, 1.05, -0.95], [2.08, 1.05, -1.05], [2.08, 2.72, -1.05], [2.38, 2.72, -1.05]], r: 0.034, col: 0xff6b35, spd: 2.0 },
  { pts: [[2.38, 0.96, 0.80], [1.96, 0.96, 0.95], [1.96, 1.85, 0.95], [1.52, 1.85, 0.95]], r: 0.032, col: 0xf5b82e, spd: 1.5 },
  { pts: [[1.32, 1.85, 0.95], [1.12, 1.85, 0.95], [1.12, 2.08, 0.95]], r: 0.030, col: 0xf5b82e, spd: 1.5 },
  { pts: [[1.12, 2.46, 0.95], [1.12, 3.85, 0.95], [0.75, 3.85, 0.95], [0.75, 4.82, 0.55], [-0.25, 4.82, 0.55], [-0.25, 5.10, 0.55]], r: 0.030, col: 0xf5b82e, spd: 1.5 },
  { pts: [[-0.40, 5.25, 0.55], [-0.52, 5.25, 0.55], [-0.52, 4.84, 0.55], [-0.52, 4.84, 0.352], [-0.62, 4.84, 0.352]], r: 0.034, col: 0x4de8ff, spd: 1.8 },
  { pts: [[-0.62, 6.62, 0.352], [0.55, 6.62, 0.352], [0.55, 3.55, 0.352], [0.85, 3.55, -0.78], [0.85, 1.15, -0.78], [1.12, 1.15, -0.78]], r: 0.042, col: 0x2998ff, spd: 1.7 },
];
const cuFlowDefs = [];
for (const d of cuDefs) {
  const path = roundedPath(d.pts, 0.11);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(18, Math.round(path.getLength() * 18)), d.r, 10, false), M.copper);
  mesh.castShadow = true; cuPipesGroup.add(mesh);
  cuFlowDefs.push({ path, col: d.col, spd: d.spd });
}
cuPipesGroup.add(mk(CY(0.068, 2.35, 12), M.foam, 0.55, 5.10, 0.35));
cuPipesGroup.add(mk(CY(0.068, 1.85, 12), M.foam, 0.85, 2.35, -0.78));
cuPipesGroup.add(mk(CY(0.09, 0.14, 16), M.brass, 0.75, 4.65, 0.55));
cuPipesGroup.add(mk(CY(0.09, 0.14, 16), M.brass, 0.55, 4.65, 0.35));
parts.tuberias_cobre.anchorFixed = new THREE.Vector3(0.75, 3.85, 0.95);

/* ===== Tuberías ===== */
const pipesGroup = makePart('tuberias');
const pipeDefs = {
  p1: { pts: [[0.77, 8.3, -0.9], [0.85, 8.3, -0.9], [0.85, 4.92, -0.9], [0.65, 4.92, -0.9]], on: () => S.active.bomba1 },
  p2: { pts: [[0.3, 5.28, -0.9], [0.3, 7.35, -0.9], [-1.1, 7.35, -0.9], [-1.1, 6.55, -0.9]], on: () => S.active.bomba1 },
  p3: { pts: [[-1.2, 4.6, -1.0], [-1.2, 0.77, -1.0]], on: () => flowing() },
  p4: { pts: [[-1.53, 0.42, -1.0], [-1.72, 0.42, -1.0], [-1.72, 1.1, -1.0], [-1.85, 1.1, -1.0]], on: () => flowing() },
  p5: { pts: [[-1.85, 3.3, -1.0], [-1.6, 3.3, -1.0], [-1.6, 3.95, -1.0], [-1.6, 3.95, 1.3], [-1.49, 3.95, 1.3]], on: () => flowing() },
  p6: { pts: [[-0.91, 3.95, 1.3], [-0.84, 3.95, 1.3]], on: () => flowing() },
  p7: { pts: [[-0.33, 3.95, 1.3], [-0.2, 3.95, 1.3], [-0.2, 3.5, 1.3]], on: () => flowing() },
};
const flows = [];
const dotGeo = new THREE.SphereGeometry(1, 10, 8);
function addFlow(curve, { color, size, spacing, speed, on }) {
  const len = curve.getLength(); const n = Math.max(2, Math.floor(len / spacing));
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const im = new THREE.InstancedMesh(dotGeo, mat, n); im.frustumCulled = false; im.visible = false; im.renderOrder = 7;
  scene.add(im);
  flows.push({ curve, len, n, im, size, speed, on, off: Math.random() });
}
for (const [k, d] of Object.entries(pipeDefs)) {
  const path = roundedPath(d.pts, 0.12);
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(16, Math.round(path.getLength() * 18)), 0.065, 10, false), M.pipe);
  m.renderOrder = 4; pipesGroup.add(m);
  addFlow(path, { color: 0x2aa8f2, size: 0.045, spacing: 0.2, speed: 1.6, on: d.on });
}
for (const f of cuFlowDefs) {
  addFlow(f.path, { color: f.col, size: 0.048, spacing: 0.24, speed: f.spd, on: () => S.active.compresor && UI.cold });
}
addFlow(evapCurve, { color: 0x4de8ff, size: 0.052, spacing: 0.42, speed: 2.2, on: () => S.active.compresor && UI.cold });
parts.tuberias.anchorFixed = new THREE.Vector3(-1.6, 4.1, 0.4);

/* ===== Cables ===== */
const wiresGroup = new THREE.Group(); scene.add(wiresGroup);
const wires = {};
function addWire(id, pts, color, glowColor, radius = 0.022) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const mat = std(color, 0.1, 0.5, { emissive: 0x000000, transparent: true, opacity: 1 });
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, radius, 6, false), mat);
  m.userData.partId = 'proteccion'; m.castShadow = true; wiresGroup.add(m);
  wires[id] = { curve, mesh: m, mat, glow: new THREE.Color(glowColor), heat: 0 };
  return curve;
}
const W = {
  ch1: addWire('ch1', [[1.6, 4.85, -0.55], [1.25, 5.0, -0.6], [1.0, 5.0, -0.75], [0.5, 4.75, -1.18], [-0.2, 4.95, -1.12]], 0xc23b3b, 0xff7a3d),
  ch2: addWire('ch2', [[1.79, 4.85, -0.6], [1.25, 5.0, -0.9], [1.0, 4.45, -1.7], [0.6, 2.5, -1.8], [0.0, 0.6, -1.6], [-0.75, 0.45, -1.2]], 0xc23b3b, 0xff7a3d),
  ch3: addWire('ch3', [[2.02, 4.85, -0.6], [1.25, 5.0, -0.3], [1.0, 4.45, 0.4], [0.2, 4.45, 1.1], [-0.6, 4.36, 1.3]], 0xc23b3b, 0xff7a3d),
  ch4: addWire('ch4', [[2.25, 4.85, -0.6], [1.25, 5.0, 0.0], [1.0, 4.42, -1.8], [-1.0, 3.9, -1.85], [-2.25, 3.95, -1.4], [-2.25, 3.8, -1.0]], 0xc23b3b, 0xff7a3d),
  ch5: addWire('ch5', [[1.9, 4.74, 0.08], [2.12, 4.42, -0.25], [2.02, 3.1, -0.75], [1.45, 1.85, -0.88], [1.02, 0.72, -0.88]], 0x2a8cff, 0x7fdcff),
  ctrl: addWire('ctrl', [[1.7, 6.6, 1.9], [1.7, 6.2, 1.0], [1.8, 5.5, 0.2], [1.9, 4.8, -0.2]], 0x2c9e66, 0x6dffb4),
  us: addWire('us', [[0.4, 11.03, -0.8], [0.95, 11.0, -1.5], [1.0, 9.0, -1.7], [1.2, 7.7, 0.2], [1.75, 7.15, 1.9]], 0xd8a72f, 0xffe27a),
  fl: addWire('fl', [[-2.2, 6.98, -1.3], [-1.0, 7.6, -1.6], [0.6, 7.65, -1.0], [1.2, 7.4, 0.6], [1.8, 7.05, 1.9]], 0xd8a72f, 0xffe27a),
  tp: addWire('tp', [[-1.9, 7.02, -0.1], [-0.8, 7.55, 0.4], [0.8, 7.5, 0.9], [1.3, 7.2, 1.4], [1.85, 6.98, 1.9]], 0xd8a72f, 0xffe27a),
  fw: addWire('fw', [[-1.2, 4.03, 1.46], [-0.2, 4.45, 1.6], [1.0, 4.66, 1.7], [1.3, 5.8, 1.75], [1.9, 6.6, 1.9]], 0xd8a72f, 0xffe27a),
  mains: addWire('mains', [[2.42, 6.38, -1.75], [2.55, 5.8, -2.2], [2.6, 2.0, -2.4], [2.9, 0.06, -3.4]], 0x1c2124, 0xffffff, 0.035),
  feed: addWire('feed', [[2.35, 6.38, -1.7], [2.3, 5.6, -1.5], [2.2, 5.05, -1.3]], 0x1c2124, 0xffffff),
  v12: addWire('v12', [[1.45, 4.95, -1.1], [1.45, 4.9, -0.75], [1.56, 4.82, -0.6]], 0xc23b3b, 0xff7a3d),
};
const POW = [['ch1', 'bomba1'], ['ch2', 'bomba2'], ['ch3', 'valvula'], ['ch4', 'uv'], ['ch5', 'compresor']];
for (const [w, k] of POW) addFlow(W[w], { color: 0xffa94d, size: 0.032, spacing: 0.32, speed: 2.2, on: () => S.active[k] && UI.wires });
addFlow(W.fw, { color: 0xffe27a, size: 0.03, spacing: 0.4, speed: 2.4, on: () => flowing() && UI.wires });
addFlow(W.mains, { color: 0xffffff, size: 0.028, spacing: 0.5, speed: 1.4, on: () => UI.wires && anyLoad() });

/* ===== Envase del usuario ===== */
let bottle, bottleWater, stream, splash;
const BOT = { x: -0.2, z: 1.3, y0: 0.45, capML: 750, fillH: 1.88 };
{
  bottle = new THREE.Group();
  const prof = [[0, 0], [0.37, 0], [0.39, 0.05], [0.39, 1.95], [0.33, 2.15], [0.21, 2.3], [0.21, 2.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const b = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), clear(0xdff3fb, 0.28)); b.renderOrder = 8; bottle.add(b);
  bottle.add(mk(CY(0.395, 0.35, 32), clear(0x2c9e66, 0.85), 0, 1.25, 0));
  bottleWater = mk(CY(0.36, 1, 32), M.water.clone()); bottleWater.geometry.translate(0, 0.5, 0); bottleWater.position.y = 0.06; bottleWater.scale.y = 0.0001; bottleWater.renderOrder = 7; bottle.add(bottleWater);
  bottle.position.set(BOT.x, BOT.y0, 5.5); bottle.visible = false; scene.add(bottle);
  stream = mk(CY(0.045, 1, 12), new THREE.MeshStandardMaterial({ color: 0x55b8ea, transparent: true, opacity: 0.8, roughness: 0.1, depthWrite: false }));
  stream.geometry.translate(0, -0.5, 0); stream.position.set(BOT.x, 3.26, BOT.z); stream.visible = false; scene.add(stream);
  splash = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 24), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.8 }));
  splash.rotation.x = Math.PI / 2; splash.visible = false; scene.add(splash);
}

/* ===== Paquetes Wi‑Fi y anillos ===== */
const packets = [], rings = [];
const ESP = new THREE.Vector3(2.3, 7.36, 1.95);
const PHONE_POS = new THREE.Vector3(3.95, 6.9, 3.6);
function sendPacket(from, to, color = 0x38c1d7, dur = 0.9) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const mid = from.clone().lerp(to, 0.5); mid.y += 1.2;
  const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
  scene.add(m); packets.push({ m, curve, t: 0, dur });
  if (from.distanceTo(ESP) < 0.5) wifiRings();
}
function wifiRings() {
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.22, 32), new THREE.MeshBasicMaterial({ color: 0x38c1d7, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
    r.position.copy(ESP); scene.add(r); rings.push({ m: r, t: -i * 0.22, dur: 1.1, kind: 'wifi' });
  }
}
function usRing() {
  const r = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.12, 28), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  r.rotation.x = Math.PI / 2; r.position.copy(US).add(parts.nivel1.group.position); scene.add(r); rings.push({ m: r, t: 0, dur: 0.9, kind: 'us' });
}
const sensorPulse = { us: 0, fl: 0, tp: 0, fw: 0 };

/* ---------- Finalizar piezas: materiales propios y anclas ---------- */
for (const p of Object.values(parts)) {
  p.group.traverse(o => {
    if (o.isMesh || o.isSprite) o.userData.partId = p.id;
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial && !o.userData.noGlow) {
      o.material = o.material.clone(); p.mats.push(o.material);
    }
  });
  const box = new THREE.Box3().setFromObject(p.group);
  p.anchor = p.anchorFixed || new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + 0.12, (box.min.z + box.max.z) / 2);
  p.center = box.isEmpty() ? p.anchor.clone() : box.getCenter(new THREE.Vector3());
  p.size = box.isEmpty() ? 2 : box.getSize(new THREE.Vector3()).length();
}
parts.proteccion.mats.push(...Object.values(wires).map(w => w.mat));
parts.pantalla.center = new THREE.Vector3(1.9, 6.95, 2.0);
parts.celular.center = PHONE_POS.clone(); parts.celular.size = 2;
parts.servidor.center = CLOUD.clone(); parts.servidor.size = 3.5;
parts.tuberias.center = new THREE.Vector3(-0.9, 4.5, 0); parts.tuberias.size = 8;
parts.proteccion.center = new THREE.Vector3(1.6, 5.5, -1.0);
parts.estructura.anchor = new THREE.Vector3(-2.7, 12.15, 1.9);
for (const p of Object.values(parts)) p.baseOpacity = p.mats.map(m => m.opacity);

/* ==========================================================================
   PANTALLA DEL DISPENSADOR (dibujo en canvas)
   ========================================================================== */
const D = { ink: '#0c3346', ink2: '#4d7180', acc: '#0b9fbd', accSoft: '#d6f1f7', eco: '#1f9e60', ecoSoft: '#d9f3e5', warn: '#f2a516', bg1: '#effafc', bg2: '#d4eef5' };
const FNT = (w, s) => `${w} ${s}px "Baloo 2", "Segoe UI", system-ui, sans-serif`;
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
}
function rr(c, x, y, w, h, r, fill, stroke, lw = 2) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function wrapText(c, text, x, y, maxW, lh) {
  const words = String(text).split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t; }
  if (line) c.fillText(line, x, y); return y;
}
function txt(c, s, x, y, font, color, align = 'left') { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); c.textAlign = 'left'; }

function drawDrop(c, x, y, s, t, mood = 'happy') {
  c.save(); c.translate(x, y);
  let by = Math.sin(t * 3) * s * 0.035;
  if (mood === 'celebrate') by = -Math.abs(Math.sin(t * 5.5)) * s * 0.22;
  if (mood === 'swim') by = Math.sin(t * 4) * s * 0.06;
  const sq = mood === 'celebrate' ? 1 + Math.max(0, Math.cos(t * 11)) * 0.06 : 1 + Math.sin(t * 6) * 0.025;
  c.translate(0, by); c.scale(sq, 1 / sq);
  const r = s * 0.37, cy = -r;
  c.beginPath(); c.moveTo(0, -s);
  c.bezierCurveTo(r * 0.55, -s * 0.74, r, -s * 0.58, r, cy);
  c.arc(0, cy, r, 0, Math.PI, false);
  c.bezierCurveTo(-r, -s * 0.58, -r * 0.55, -s * 0.74, 0, -s);
  const g = c.createLinearGradient(0, -s, 0, 0); g.addColorStop(0, '#7fdcf0'); g.addColorStop(1, '#1f9fd0');
  c.fillStyle = g; c.fill(); c.lineWidth = Math.max(2, s * 0.025); c.strokeStyle = '#0d6f96'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-r * 0.45, cy - r * 0.55, r * 0.14, r * 0.26, -0.5, 0, Math.PI * 2); c.fill();
  const ex = r * 0.36, ey = cy - r * 0.08;
  const blink = (t % 3.4) < 0.13;
  c.fillStyle = '#0c3346'; c.strokeStyle = '#0c3346'; c.lineWidth = Math.max(2, s * 0.03); c.lineCap = 'round';
  if (mood === 'celebrate' || mood === 'done') {
    for (const sx2 of [-ex, ex]) { c.beginPath(); c.arc(sx2, ey + r * 0.06, r * 0.13, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  } else if (blink) {
    for (const sx2 of [-ex, ex]) { c.beginPath(); c.moveTo(sx2 - r * 0.12, ey); c.lineTo(sx2 + r * 0.12, ey); c.stroke(); }
  } else {
    for (const sx2 of [-ex, ex]) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(sx2, ey, r * 0.17, r * 0.21, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#0c3346'; c.beginPath(); c.arc(sx2 + r * 0.03, ey + r * 0.04, r * 0.1, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(sx2 + r * 0.07, ey - r * 0.01, r * 0.035, 0, Math.PI * 2); c.fill();
    }
  }
  c.fillStyle = 'rgba(255,120,150,.45)';
  for (const sx2 of [-r * 0.62, r * 0.62]) { c.beginPath(); c.ellipse(sx2, cy + r * 0.2, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = '#0c3346'; c.lineWidth = Math.max(2, s * 0.028);
  c.beginPath();
  if (mood === 'sad') c.arc(0, cy + r * 0.48, r * 0.2, Math.PI * 1.15, Math.PI * 1.85);
  else if (mood === 'celebrate' || mood === 'done') { c.fillStyle = '#0c3346'; c.arc(0, cy + r * 0.2, r * 0.22, 0.05 * Math.PI, 0.95 * Math.PI); c.closePath(); c.fill(); }
  else c.arc(0, cy + r * 0.18, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
  c.lineWidth = Math.max(3, s * 0.05); c.strokeStyle = '#1f9fd0';
  if (mood === 'wave') {
    const a = Math.sin(t * 6) * 0.5;
    c.save(); c.translate(r * 0.92, cy); c.rotate(-0.9 + a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.3, -r * 0.2, r * 0.45, -r * 0.5); c.stroke(); c.restore();
  } else if (mood === 'celebrate') {
    for (const sgn of [-1, 1]) { c.beginPath(); c.moveTo(sgn * r * 0.9, cy); c.quadraticCurveTo(sgn * r * 1.25, cy - r * 0.4, sgn * r * 1.2, cy - r * 0.85); c.stroke(); }
  }
  c.restore();
}
function leaf(c, x, y, s, color) {
  c.save(); c.translate(x, y); c.rotate(-0.6); c.fillStyle = color;
  c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.9, 0, 0, s); c.quadraticCurveTo(-s * 0.9, 0, 0, -s); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -s * 0.8); c.lineTo(0, s * 0.9); c.stroke(); c.restore();
}
function bottleIcon(c, cx, by, h, frac, color = D.acc) {
  const w = h * 0.42;
  c.save();
  c.beginPath(); c.roundRect(cx - w / 2, by - h * 0.78, w, h * 0.78, w * 0.22);
  c.moveTo(cx - w * 0.28, by - h * 0.78); c.lineTo(cx - w * 0.22, by - h * 0.92); c.lineTo(cx + w * 0.22, by - h * 0.92); c.lineTo(cx + w * 0.28, by - h * 0.78);
  c.strokeStyle = D.ink; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.roundRect(cx - w / 2 + 4, by - h * 0.78 * frac - 1, w - 8, h * 0.78 * frac - 3, 6); c.fillStyle = color; c.globalAlpha = 0.8; c.fill(); c.globalAlpha = 1;
  rr(c, cx - w * 0.2, by - h, w * 0.4, h * 0.08, 3, D.eco);
  c.restore();
}
const QR = (() => {
  const n = 25, m = []; let s = 1337; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < n; y++) { m[y] = []; for (let x = 0; x < n; x++) m[y][x] = rnd() > 0.5; }
  const finder = (ox, oy) => {
    for (let i = -1; i <= 7; i++) for (const [xx, yy] of [[ox + i, oy - 1], [ox + i, oy + 7], [ox - 1, oy + i], [ox + 7, oy + i]]) if (xx >= 0 && yy >= 0 && xx < n && yy < n) m[yy][xx] = false;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) m[oy + y][ox + x] = x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4);
  };
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7); return m;
})();
function drawQR(c, x, y, size, color = D.ink) {
  const n = QR.length, s = size / n; c.fillStyle = color;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (QR[j][i]) c.fillRect(Math.floor(x + i * s), Math.floor(y + j * s), Math.ceil(s), Math.ceil(s));
}
function wifiIcon(c, x, y, color) {
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 3; c.lineCap = 'round';
  for (const r of [7, 13, 19]) { c.beginPath(); c.arc(x, y, r, -Math.PI * 0.78, -Math.PI * 0.22); c.stroke(); }
  c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill();
}
function check(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = r * 0.22; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.02); c.lineTo(x - r * 0.1, y + r * 0.35); c.lineTo(x + r * 0.48, y - r * 0.35); c.stroke();
}

let hits = [];
function hit(x, y, w, h, act) { hits.push({ x, y, w, h, act }); }
const SEL_RECT = i => ({ x: 24 + i * 202, y: 146, w: 190, h: 238 });

function drawScreen(t) {
  const c = sx; hits = [];
  const g = c.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, D.bg1); g.addColorStop(1, D.bg2);
  c.fillStyle = g; c.fillRect(0, 0, 640, 480);
  c.textBaseline = 'alphabetic';
  const low = S.tank1 < H.umbralNivelBajo;
  // Barra superior
  c.fillStyle = low ? (Math.sin(t * 4) > 0 ? '#c97a00' : '#a86400') : D.ink; c.fillRect(0, 0, 640, 46);
  c.textBaseline = 'middle';
  if (low) {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(24, 34); c.lineTo(36, 12); c.lineTo(48, 34); c.closePath(); c.fill();
    txt(c, '!', 36, 27, FNT(800, 18), '#a86400', 'center');
    txt(c, `${CONFIG.pantalla.nivelBajo} · ${f0(S.tank1 * 100)} % · ${CONFIG.pantalla.nivelBajoSub}`, 58, 25, FNT(700, 20), '#fff');
  } else {
    drawDrop(c, 26, 38, 30, t * 0.5);
    txt(c, CONFIG.proyecto.nombre, 46, 25, FNT(800, 24), '#fff');
    txt(c, `Depósito ${f0(S.tank1 * 100)} %`, 470, 25, FNT(600, 17), '#bfeaf3', 'right');
  }
  txt(c, `${S.active.compresor ? '❄ ' : ''}${f1(S.temp)} °C`, 572, 25, FNT(600, 17), S.active.compresor ? '#7fe0f0' : '#fff', 'right');
  wifiIcon(c, 608, 32, '#7fe0f0');
  c.textBaseline = 'alphabetic';

  // En mantenimiento la pantalla lo avisa (salvo que esté terminando una venta)
  const sc = S.maint && !S.running && !(S.live && LIVE.phase === 'dispensing') ? 'maint' : S.screen;
  if (sc === 'maint') scrMaint(c, t);
  else if (sc === 'uso') scrUso(c, t);
  else if (sc === 'idle') scrIdle(c, t);
  else if (sc === 'oos') scrOOS(c, t);
  else if (sc === 'qr') scrQR(c, t);
  else if (sc === 'select') scrSelect(c, t);
  else if (sc === 'validate') scrValidate(c, t);
  else if (sc === 'place') scrPlace(c, t);
  else if (sc === 'prep') scrPrep(c, t);
  else if (sc === 'dispense') scrDispense(c, t);
  else if (sc === 'done') scrDone(c, t);
  else if (sc === 'live-reserved') scrLiveReserved(c, t);

  if (S.tap) {
    const p = (performance.now() - S.tap.t0) / 650;
    if (p < 1) {
      c.globalAlpha = 1 - p; c.fillStyle = 'rgba(11,159,189,.25)'; c.beginPath(); c.arc(S.tap.x, S.tap.y, 14 + 46 * p, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(12,51,70,.55)'; c.beginPath(); c.arc(S.tap.x, S.tap.y, 10, 0, Math.PI * 2); c.fill();
    } else S.tap = null;
  }
  SCR.tex.needsUpdate = true;
}
// Pantalla «En mantenimiento»: llave, motivo y, si el proveedor está rellenando, el nivel subiendo.
function scrMaint(c, t) {
  rr(c, 28, 66, 584, 392, 24, '#ffffff');
  // llave inglesa
  c.save(); c.translate(120, 190); c.rotate(-0.6 + Math.sin(t * 2) * 0.06);
  c.fillStyle = '#f2a516'; c.beginPath(); c.roundRect(-14, -10, 28, 120, 12); c.fill();
  c.beginPath(); c.arc(0, -22, 40, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-14, -66, 28, 46, 6); c.fill();
  c.restore();
  txt(c, 'En mantenimiento', 210, 150, FNT(800, 40), D.ink);
  const filling = S.llenando, enSitio = SUP.estado === 'en_sitio';
  c.font = FNT(600, 20); c.fillStyle = D.ink2;
  wrapText(c, enSitio ? (filling ? 'El proveedor está llenando el depósito principal con la manguera.' : 'Llegó el proveedor de agua: está conectando la manguera.') : (S.maint || ''), 210, 186, 380, 26);
  if (enSitio) {
    const f = Math.max(0, Math.min(1, S.tank1));
    rr(c, 210, 262, 370, 26, 13, '#e6f1f5'); rr(c, 212, 264, Math.max(22, 366 * f), 22, 11, '#1f9fd0');
    txt(c, `Depósito principal ${f0(f * 100)} %`, 210, 316, FNT(700, 20), D.ink);
  }
  rr(c, 52, 366, 536, 70, 18, '#fff4dc');
  txt(c, 'No se puede comprar por ahora. Vuelve en unos minutos.', 76, 408, FNT(700, 19), '#8a5300');
}
function ecoCard(c, x, y, w, h, t, period, big = 64) {
  const msgs = CONFIG.mensajesEco; const idx = Math.floor(t / period) % msgs.length; const ph = (t % period) / period;
  const a = Math.max(0, Math.min(1, ph * 8, (1 - ph) * 8)); const m = msgs[idx];
  rr(c, x, y, w, h, 20, '#ffffff');
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 20); c.clip();
  c.globalAlpha = a; const off = (1 - a) * 20;
  c.font = FNT(700, big > 40 ? 16 : 14); const tw = c.measureText(m.tag.toUpperCase()).width;
  rr(c, x + 22, y + 18 - off * 0, tw + 22, 26, 13, D.ecoSoft);
  txt(c, m.tag.toUpperCase(), x + 33, y + 37, FNT(700, big > 40 ? 16 : 14), D.eco);
  txt(c, m.dato, x + 22 + off, y + 26 + big * 1.15, FNT(800, big), D.acc);
  c.font = FNT(600, big > 40 ? 23 : 16); c.fillStyle = D.ink;
  wrapText(c, m.texto, x + 22, y + 44 + big * 1.15 + (big > 40 ? 28 : 18), w - 44, big > 40 ? 28 : 20);
  c.globalAlpha = 1;
  for (let i = 0; i < msgs.length; i++) { c.fillStyle = i === idx ? D.acc : '#c6dde3'; c.beginPath(); c.arc(x + w - 22 - (msgs.length - 1 - i) * 14, y + 30, 4, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
function scrIdle(c, t) {
  ecoCard(c, 24, 62, 592, 248, t, 6, 66);
  drawDrop(c, 92, 462, 128, t, 'wave');
  txt(c, CONFIG.pantalla.comunidadTitulo, 168, 340, FNT(700, 15), D.ink2);
  txt(c, `${f0(S.com.botellas)} botellas evitadas`, 168, 372, FNT(800, 27), D.eco);
  txt(c, `${f0(S.com.litros)} L servidos · ${f1(S.com.botellas * CONFIG.gramosPET / 1000)} kg de PET`, 168, 398, FNT(600, 17), D.ink2);
  const p = 1 + Math.sin(t * 3) * 0.025;
  c.save(); c.translate(498, 438); c.scale(p, p);
  rr(c, -118, -29, 236, 58, 29, D.acc);
  txt(c, CONFIG.pantalla.botonInicio, 0, 8, FNT(800, 22), '#fff', 'center'); c.restore();
  hit(380, 409, 236, 58, 'start');
}
function scrOOS(c, t) {
  drawDrop(c, 140, 380, 170, t, 'sad');
  txt(c, CONFIG.pantalla.fueraServicio, 270, 200, FNT(800, 40), D.ink);
  c.font = FNT(600, 22); c.fillStyle = D.ink2; wrapText(c, CONFIG.pantalla.fueraServicioSub, 270, 240, 340, 28);
}
function scrQR(c, t) {
  rr(c, 28, 66, 252, 290, 22, '#fff');
  const img = S.live ? LIVE.qrImg : null;
  if (img && img.complete && img.naturalWidth) c.drawImage(img, 49, 84, 210, 210);
  else drawQR(c, 49, 84, 210);
  if (S.live && LIVE.qrCode) {
    txt(c, LIVE.qrCode.split('').join(' '), 154, 334, FNT(800, 30), D.acc, 'center');
    const e = Math.max(0, Math.round((LIVE.codeExp - Date.now()) / 1000));
    txt(c, `Cambia en ${e} s · un solo uso`, 154, 392, FNT(600, 15), D.ink2, 'center');
    drawDrop(c, 560, 462, 90, t, 'wave');
  } else txt(c, `Sesión ${CONFIG.proyecto.dispensador.split(' ')[0]}-${(7300 + S.usos * 17) % 9999}`, 154, 330, FNT(600, 16), D.ink2, 'center');
  c.font = FNT(800, 32); c.fillStyle = D.ink; wrapText(c, CONFIG.pantalla.qrTitulo, 306, 104, 310, 36);
  CONFIG.pantalla.qrPasos.forEach((s, i) => {
    const y = 180 + i * 56; c.fillStyle = D.acc; c.beginPath(); c.arc(322, y, 16, 0, Math.PI * 2); c.fill();
    txt(c, String(i + 1), 322, y + 7, FNT(800, 18), '#fff', 'center');
    c.font = FNT(600, 20); c.fillStyle = D.ink; wrapText(c, s, 348, y + 7, 262, 22);
  });
  if (S.qrScanned) {
    c.fillStyle = 'rgba(12,51,70,.35)'; c.fillRect(0, 46, 640, 434);
    rr(c, 80, 140, 480, 230, 26, '#fff');
    check(c, 150, 220, 36, D.eco);
    txt(c, CONFIG.pantalla.sesionOk, 206, 210, FNT(800, 32), D.ink);
    txt(c, `Hola, ${CONFIG.usuario.nombre}`, 206, 244, FNT(600, 21), D.ink2);
    rr(c, 110, 290, 420, 50, 25, D.accSoft);
    txt(c, `Saldo virtual: ${money(S.saldo)}`, 320, 323, FNT(700, 21), D.ink, 'center');
  }
}
function scrLiveReserved(c, t) {
  txt(c, 'Sesión iniciada', 28, 96, FNT(800, 34), D.ink);
  txt(c, 'Elige tu volumen y paga en la app AquaVida', 28, 126, FNT(600, 19), D.ink2);
  CONFIG.volumenes.slice(0, 3).forEach((v, i) => {
    const R = SEL_RECT(i);
    rr(c, R.x, R.y, R.w, R.h, 20, '#fff', '#c6dde3', 2);
    bottleIcon(c, R.x + R.w / 2, R.y + 112, 50 + v.ml / 750 * 46, Math.min(1, v.ml / 750));
    txt(c, `${f0(v.ml)} mL`, R.x + R.w / 2, R.y + 160, FNT(800, 32), D.ink, 'center');
    txt(c, money0(v.precio), R.x + R.w / 2, R.y + 192, FNT(700, 22), D.acc, 'center');
    txt(c, `= ${botellasTxt(v.ml, true)}`, R.x + R.w / 2, R.y + 220, FNT(600, 16), D.eco, 'center');
  });
  const dots = '.'.repeat(1 + Math.floor(t * 2) % 3);
  txt(c, `Esperando la autorización del servidor${dots}`, 320, 430, FNT(600, 19), D.ink2, 'center');
}
function scrSelect(c, t) {
  txt(c, CONFIG.pantalla.seleccionTitulo, 28, 96, FNT(800, 34), D.ink);
  txt(c, `Saldo virtual: ${money(S.saldo)} · prueba`, 28, 126, FNT(600, 18), D.ink2);
  CONFIG.volumenes.slice(0, 3).forEach((v, i) => {
    const R = SEL_RECT(i); const sel = S.selML === v.ml;
    rr(c, R.x, R.y, R.w, R.h, 20, sel ? D.accSoft : '#fff', sel ? D.acc : '#c6dde3', sel ? 4 : 2);
    bottleIcon(c, R.x + R.w / 2, R.y + 112, 50 + v.ml / 750 * 46, Math.min(1, v.ml / 750));
    txt(c, `${f0(v.ml)} mL`, R.x + R.w / 2, R.y + 160, FNT(800, 32), D.ink, 'center');
    txt(c, money0(v.precio), R.x + R.w / 2, R.y + 192, FNT(700, 22), D.acc, 'center');
    txt(c, `= ${botellasTxt(v.ml, true)}`, R.x + R.w / 2, R.y + 220, FNT(600, 16), D.eco, 'center');
    hit(R.x, R.y, R.w, R.h, 'sel:' + v.ml);
  });
  txt(c, CONFIG.pantalla.seleccionHint, 320, 430, FNT(600, 19), D.ink2, 'center');
}
function scrValidate(c, t) {
  txt(c, CONFIG.pantalla.validando, 36, 104, FNT(800, 32), D.ink);
  if (!S.authorized) { c.strokeStyle = D.acc; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(578, 92, 20, t * 6, t * 6 + 4.2); c.stroke(); }
  else check(c, 578, 92, 22, D.eco);
  CONFIG.pantalla.checks.forEach((s, i) => {
    const y = 168 + i * 62; const done = S.valStage > i;
    rr(c, 32, y - 28, 576, 52, 16, '#fff');
    if (done) check(c, 64, y - 2, 16, D.eco);
    else { c.strokeStyle = '#c6dde3'; c.lineWidth = 4; c.beginPath(); c.arc(64, y - 2, 14, 0, Math.PI * 2); c.stroke(); if (S.valStage === i) { c.strokeStyle = D.acc; c.beginPath(); c.arc(64, y - 2, 14, t * 7, t * 7 + 1.6); c.stroke(); } }
    txt(c, s, 94, y + 5, FNT(600, 21), done ? D.ink : D.ink2);
  });
  txt(c, `${f0(S.selML)} mL · ${money0(priceOf(S.selML))}`, 36, 400, FNT(700, 20), D.ink2);
  if (S.authorized) { rr(c, 300, 372, 308, 50, 25, D.eco); txt(c, CONFIG.pantalla.autorizado, 454, 405, FNT(800, 20), '#fff', 'center'); }
}
function scrPlace(c, t) {
  c.font = FNT(800, 32); c.fillStyle = D.ink; c.textAlign = 'center'; wrapText(c, CONFIG.pantalla.colocar, 320, 100, 560, 36); c.textAlign = 'left';
  rr(c, 290, 150, 60, 30, 8, '#9fb2b9'); rr(c, 308, 178, 24, 26, 6, '#9fb2b9');
  const yy = 236 + Math.abs(Math.sin(t * 3)) * 14;
  c.fillStyle = D.acc; c.beginPath(); c.moveTo(320, yy + 26); c.lineTo(300, yy); c.lineTo(340, yy); c.closePath(); c.fill();
  bottleIcon(c, 320, 420, 140, 0.05, D.acc);
  txt(c, CONFIG.pantalla.colocarSub, 320, 458, FNT(600, 18), D.ink2, 'center');
}
function scrPrep(c, t) {
  txt(c, CONFIG.pantalla.preparando, 36, 110, FNT(800, 34), D.ink);
  txt(c, CONFIG.pantalla.preparandoSub, 36, 145, FNT(600, 20), D.ink2);
  rr(c, 36, 196, 400, 34, 17, '#fff', '#c6dde3');
  rr(c, 40, 200, Math.max(26, 392 * S.tank2), 26, 13, D.acc);
  txt(c, `Depósito secundario ${f0(S.tank2 * 100)} %`, 36, 262, FNT(700, 20), D.ink);
  drawDrop(c, 530, 420, 150, t, 'happy');
  ecoCard(c, 36, 296, 400, 160, t, 5, 30);
}
function scrDispense(c, t) {
  const frac = S.targetML ? Math.min(1, S.sensorML / S.targetML) : 0;
  const bx = 70, bw = 150, bTop = 150, bBot = 446, bH = bBot - bTop;
  // botella
  c.save();
  c.beginPath(); c.roundRect(bx, bTop, bw, bH, 28);
  c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  c.clip();
  const fillFrac = frac * (S.targetML / 750);
  const wy = bBot - bH * fillFrac;
  const wg = c.createLinearGradient(0, wy, 0, bBot); wg.addColorStop(0, '#5cc8ef'); wg.addColorStop(1, '#1a8fc6');
  c.fillStyle = wg; c.beginPath(); c.moveTo(bx, bBot);
  for (let x = 0; x <= bw; x += 6) c.lineTo(bx + x, wy + Math.sin(x / 18 + t * 5) * 4);
  c.lineTo(bx + bw, bBot); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 6; i++) { const yy = bBot - ((t * 40 + i * 47) % Math.max(10, bBot - wy)); c.beginPath(); c.arc(bx + 22 + (i * 23) % (bw - 40), yy, 3 + (i % 3), 0, Math.PI * 2); c.fill(); }
  c.restore();
  c.strokeStyle = D.ink; c.lineWidth = 4; c.beginPath(); c.roundRect(bx, bTop, bw, bH, 28); c.stroke();
  c.beginPath(); c.moveTo(bx + 34, bTop); c.lineTo(bx + 52, bTop - 36); c.lineTo(bx + bw - 52, bTop - 36); c.lineTo(bx + bw - 34, bTop); c.stroke();
  rr(c, bx + 4, bTop + bH * 0.42, bw - 8, 34, 4, 'rgba(31,158,96,.85)');
  txt(c, 'REUTILIZABLE', bx + bw / 2, bTop + bH * 0.42 + 23, FNT(700, 14), '#fff', 'center');
  // marca de objetivo
  const ty = bBot - bH * (S.targetML / 750);
  c.setLineDash([8, 6]); c.strokeStyle = D.eco; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 14, ty); c.lineTo(bx + bw + 14, ty); c.stroke(); c.setLineDash([]);
  txt(c, `${f0(S.targetML)}`, bx - 18, ty + 5, FNT(700, 14), D.eco, 'right');
  // gotas cayendo
  if (flowing()) for (let i = 0; i < 3; i++) { const p = ((t * 1.6 + i / 3) % 1); const yy = 74 + p * (wy - 80); drawMiniDrop(c, bx + bw / 2 + Math.sin(i * 2) * 6, yy, 7); }
  // mascota flotando
  drawDrop(c, bx + bw / 2, Math.min(bBot - 6, wy + 30), 62, t, 'swim');
  // derecha
  const x0 = 272;
  txt(c, CONFIG.pantalla.dispensando, x0, 82, FNT(700, 16), D.acc);
  const pct = Math.round((1 - frac) * 100);
  txt(c, `${CONFIG.pantalla.faltan} ${pct} %`, x0, 140, FNT(800, 52), D.ink);
  txt(c, `${f0(S.sensorML)} de ${f0(S.targetML)} mL`, x0, 174, FNT(700, 22), D.ink2);
  rr(c, x0, 190, 344, 18, 9, '#ffffff', '#c6dde3');
  rr(c, x0 + 2, 192, Math.max(14, 340 * frac), 14, 7, D.acc);
  txt(c, `Sensor de flujo: ${f0(S.pulses)} pulsos · ${f1(H.caudalSalidaLmin)} L/min`, x0, 232, FNT(600, 15), D.ink2);
  rr(c, x0, 246, 344, 50, 25, D.ecoSoft);
  leaf(c, x0 + 26, 271, 12, D.eco);
  txt(c, `${CONFIG.pantalla.economizando} ${botellasTxt(S.targetML)}`, x0 + 46, 278, FNT(700, 19), D.eco);
  ecoCard(c, x0, 310, 344, 156, t, 5, 30);
}
function drawMiniDrop(c, x, y, s) {
  c.fillStyle = '#2aa8e0'; c.beginPath(); c.moveTo(x, y - s * 1.5); c.quadraticCurveTo(x + s, y, x, y + s * 0.6); c.quadraticCurveTo(x - s, y, x, y - s * 1.5); c.fill();
}
function scrDone(c, t) {
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, life = (t * 0.6 + i * 0.13) % 1;
    const xx = 150 + Math.cos(a) * (40 + life * 140), yy = 250 + Math.sin(a) * 60 - life * 120 + life * life * 220;
    c.globalAlpha = 1 - life; c.fillStyle = ['#38c1d7', '#4cc68c', '#ffd36a', '#ff8fa3'][i % 4]; c.fillRect(xx, yy, 8, 5); c.globalAlpha = 1;
  }
  drawDrop(c, 150, 446, 200, t, 'celebrate');
  const x0 = 300;
  txt(c, CONFIG.pantalla.listo, x0, 120, FNT(800, 56), D.eco);
  txt(c, `${f0(S.targetML)} mL servidos`, x0, 160, FNT(700, 26), D.ink);
  c.font = FNT(600, 21); c.fillStyle = D.ink;
  const y = wrapText(c, `${CONFIG.pantalla.economizaste} ${botellasTxt(S.targetML)} plástica (${f0(S.targetML / CONFIG.botellaRefML * CONFIG.gramosPET)} g de PET).`, x0, 204, 316, 26);
  rr(c, x0, y + 22, 316, 74, 18, '#fff');
  txt(c, 'COMUNIDAD UCE', x0 + 18, y + 48, FNT(700, 14), D.ink2);
  txt(c, `${f0(S.com.botellas)} botellas evitadas`, x0 + 18, y + 80, FNT(800, 23), D.eco);
  txt(c, `Saldo: ${money(S.saldo)}`, x0, y + 130, FNT(600, 18), D.ink2);
  txt(c, CONFIG.pantalla.gracias, x0, y + 158, FNT(600, 17), D.acc);
}

/* ---------- Celular ---------- */
function drawPhone(t) {
  const c = px, Wd = 300;
  c.fillStyle = '#f2f9fa'; c.fillRect(0, 0, 300, 600);
  c.textBaseline = 'alphabetic';
  txt(c, new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }), 22, 22, FNT(600, 14), D.ink);
  rr(c, 248, 11, 30, 13, 4, null, D.ink, 2); c.fillStyle = D.ink; c.fillRect(251, 14, 20, 7);
  c.fillStyle = D.acc; c.fillRect(0, 32, Wd, 92);
  txt(c, CONFIG.proyecto.nombre, 20, 70, FNT(800, 26), '#fff');
  txt(c, `Saldo virtual: ${money(S.saldo)}`, 20, 98, FNT(600, 15), '#e6fbff');
  rr(c, 218, 52, 64, 22, 11, 'rgba(255,255,255,.2)'); txt(c, 'PRUEBA', 250, 68, FNT(700, 12), '#fff', 'center');
  const A = CONFIG.app, ph = S.phone, cx = 150;
  if (ph === 'home') {
    rr(c, 20, 150, 260, 120, 20, '#fff');
    txt(c, 'Botellas evitadas', 40, 182, FNT(600, 15), D.ink2);
    txt(c, `${f1(S.userBottles)} este semestre`, 40, 214, FNT(800, 24), D.eco);
    rr(c, 40, 232, 220, 12, 6, '#e3eef1'); rr(c, 40, 232, 220 * Math.min(1, S.userBottles / CONFIG.usuario.metaInsignia), 12, 6, D.eco);
    txt(c, `${CONFIG.usuario.insignia}: ${f0(S.userBottles)}/${CONFIG.usuario.metaInsignia}`, 40, 262, FNT(600, 13), D.ink2);
    rr(c, 20, 300, 260, 64, 32, D.acc); txt(c, A.escanear, cx, 340, FNT(800, 22), '#fff', 'center');
    drawDrop(c, cx, 540, 120, t, 'wave');
  } else if (ph === 'scan') {
    rr(c, 20, 140, 260, 330, 20, '#0b1d24');
    drawQR(c, 75, 230, 150, '#e8f4f7');
    c.strokeStyle = '#38c1d7'; c.lineWidth = 5;
    for (const [x, y, dx, dy] of [[60, 215, 1, 1], [240, 215, -1, 1], [60, 395, 1, -1], [240, 395, -1, -1]]) { c.beginPath(); c.moveTo(x, y + dy * 28); c.lineTo(x, y); c.lineTo(x + dx * 28, y); c.stroke(); }
    const ly = 225 + (Math.sin(t * 4) * 0.5 + 0.5) * 160; c.fillStyle = 'rgba(56,193,215,.85)'; c.fillRect(64, ly, 172, 3);
    c.font = FNT(600, 16); c.fillStyle = D.ink; c.textAlign = 'center'; wrapText(c, A.apunta, cx, 505, 240, 20); c.textAlign = 'left';
  } else if (ph === 'login') {
    check(c, cx, 200, 40, D.eco);
    txt(c, CONFIG.pantalla.sesionOk, cx, 284, FNT(800, 26), D.ink, 'center');
    txt(c, `${A.conectado} ${CONFIG.proyecto.dispensador}`, cx, 314, FNT(600, 15), D.ink2, 'center');
    c.font = FNT(600, 17); c.fillStyle = D.ink; c.textAlign = 'center'; wrapText(c, A.eligeEnPantalla, cx, 380, 240, 22); c.textAlign = 'left';
  } else if (ph === 'confirm' || ph === 'paying') {
    rr(c, 20, 150, 260, 230, 20, '#fff');
    txt(c, A.confirmar, 40, 186, FNT(700, 16), D.ink2);
    txt(c, `${f0(S.selML)} mL de agua`, 40, 226, FNT(800, 28), D.ink);
    txt(c, money(priceOf(S.selML)), 40, 270, FNT(800, 36), D.acc);
    txt(c, `= ${botellasTxt(S.selML)} evitada${S.selML > CONFIG.botellaRefML ? 's' : ''}`, 40, 300, FNT(600, 15), D.eco);
    const pr = ph === 'paying' ? 0.94 : 1;
    c.save(); c.translate(cx, 420); c.scale(pr, pr); rr(c, -130, -32, 260, 64, 32, ph === 'paying' ? D.eco : D.acc);
    txt(c, A.pagar, 0, 8, FNT(800, 21), '#fff', 'center'); c.restore();
    txt(c, A.pruebaNota, cx, 486, FNT(600, 13), D.ink2, 'center');
  } else if (ph === 'paid') {
    check(c, cx, 200, 40, D.eco);
    txt(c, A.aprobado, cx, 284, FNT(800, 26), D.ink, 'center');
    txt(c, `Saldo restante ${money(S.saldo)}`, cx, 316, FNT(600, 16), D.ink2, 'center');
    txt(c, A.pruebaNota, cx, 346, FNT(600, 13), D.ink2, 'center');
    txt(c, 'Coloca tu envase en el dispensador', cx, 400, FNT(600, 15), D.acc, 'center');
  } else if (ph === 'dispense') {
    const frac = S.targetML ? Math.min(1, S.sensorML / S.targetML) : 0;
    txt(c, A.dispensando, cx, 190, FNT(800, 26), D.ink, 'center');
    txt(c, `${Math.round(frac * 100)} %`, cx, 260, FNT(800, 54), D.acc, 'center');
    rr(c, 30, 290, 240, 16, 8, '#e3eef1'); rr(c, 30, 290, Math.max(16, 240 * frac), 16, 8, D.acc);
    txt(c, `${f0(S.sensorML)} / ${f0(S.targetML)} mL`, cx, 334, FNT(600, 16), D.ink2, 'center');
    drawDrop(c, cx, 520, 110, t, 'swim');
  } else if (ph === 'done') {
    rr(c, 20, 146, 260, 270, 20, '#fff');
    txt(c, A.gracias, cx, 182, FNT(800, 18), D.eco, 'center');
    c.font = FNT(600, 16); c.fillStyle = D.ink; c.textAlign = 'center';
    wrapText(c, `Con tus ${f0(S.targetML)} mL de hoy evitaste ${botellasTxt(S.targetML)} plástica (${f0(S.targetML / CONFIG.botellaRefML * CONFIG.gramosPET)} g de PET). Ya llevas ${f1(S.userBottles)} botellas evitadas este semestre.`, cx, 216, 230, 22);
    c.textAlign = 'left';
    rr(c, 40, 352, 220, 12, 6, '#e3eef1'); rr(c, 40, 352, 220 * Math.min(1, S.userBottles / CONFIG.usuario.metaInsignia), 12, 6, D.eco);
    txt(c, `${CONFIG.usuario.insignia}: ${f0(S.userBottles)}/${CONFIG.usuario.metaInsignia}`, cx, 392, FNT(600, 13), D.ink2, 'center');
    drawDrop(c, cx, 560, 120, t, 'celebrate');
  }
  PH.tex.needsUpdate = true;
}

/* ==========================================================================
   LÓGICA / SIMULACIÓN
   ========================================================================== */
function flowing() { return S.active.bomba2 && S.active.valvula; }
function anyLoad() { return S.active.bomba1 || S.active.bomba2 || S.active.valvula || S.active.uv || S.active.compresor; }
function relaysOn() { return ['bomba1', 'bomba2', 'valvula', 'uv', 'compresor'].filter(k => S.active[k]).length; }
function powerNow() {
  const a = S.active;
  const dcLoad = EN.esp32W + EN.sensoresW + (a.bomba1 ? EN.bomba1W : 0) + (a.bomba2 ? EN.bomba2W : 0) + (a.valvula ? EN.valvulaW : 0) + (a.uv ? EN.uvW : 0) + relaysOn() * EN.releW;
  const acLoad = a.compresor ? (EN.compresorW + EN.ventiladorCondW) : 0;
  return dcLoad * (1 + EN.perdidasFuente) + acLoad;
}
let sensorTimers = { us: 0, fl: 0, tp: 0 };
const spark = [];
let sparkAcc = 0;
function physics(dt) {
  simT += dt;
  // En modo En vivo los niveles, la temperatura y el volumen los manda la plataforma.
  if (!S.live) physicsDemo(dt);
  const P = powerNow(); S.energyWh += P * dt / 3600;
  sparkAcc += dt; if (sparkAcc >= 0.25) { sparkAcc = 0; spark.push(P); if (spark.length > 160) spark.shift(); }
  // lecturas de sensores
  sensorTimers.us += dt; sensorTimers.fl += dt; sensorTimers.tp += dt;
  if (sensorTimers.us > 2) { sensorTimers.us = 0; usRing(); sensorPulse.us = 1; }
  if (sensorTimers.fl > 2.5) { sensorTimers.fl = 0; sensorPulse.fl = 1; }
  if (sensorTimers.tp > 3) { sensorTimers.tp = 0; sensorPulse.tp = 1; }
  // Alerta de nivel bajo → aviso al proveedor. Con plataforma (o demo) conectada, el aviso lo maneja el servidor
  // y aquí sólo se refleja (verAviso); sin conexión se simula localmente con los mismos pasos.
  if (!S.platform && !S.live && !USO.activo) avisoLocal(dt);
}
// Simulación local (modelo suelto, sin plataforma): mismos pasos y tiempos que el servidor.
let LOCAL_AV = null;
const LOCAL_MOTIVO = 'Reabastecimiento: el proveedor está llenando el depósito';
function avisoLocal(dt) {
  const now = Date.now();
  if (S.tank1 < H.umbralNivelBajo && !S.alertSent && !LOCAL_AV) { S.alertSent = true; LOCAL_AV = { id: 'local' + now, tipo: 'aviso', estado: 'enviado', nivel: S.tank1, creado: now }; }
  if (S.tank1 >= H.umbralNivelBajo + 0.02 && S.alertSent) S.alertSent = false;
  const a = LOCAL_AV;
  if (a) {
    if (a.estado === 'enviado' && now - a.creado > 8000) { a.estado = 'confirmado'; a.llega = now + 40 * 60e3; }
    if (a.estado === 'confirmado') { a.llega_en_s = Math.max(0, Math.round((a.llega - now) / 1000)); if (now >= a.llega) localLlegar(a, now); }
    if (a.estado === 'en_sitio') {
      a.conectando = now - a.llego < 12000; S.llenando = !a.conectando && S.tank1 < 1;
      if (S.llenando) S.tank1 = Math.min(1, S.tank1 + 0.02 * dt); // ~30 L/min con la manguera (25 L en ~50 s)
      if (!a.conectando && S.tank1 >= 1) { a.estado = 'reabastecido'; a.reabastecido = now; S.llenando = false; if (S.maint === LOCAL_MOTIVO) S.maint = null; }
    }
    if (a.estado === 'reabastecido' && now - a.reabastecido > 25000) LOCAL_AV = null;
  }
  verAviso(LOCAL_AV, { llenando: S.llenando });
}
function localLlegar(a, now) { a.estado = 'en_sitio'; a.llego = now; a.conectando = true; S.maint = LOCAL_MOTIVO; }
function localAdelantar() {
  const now = Date.now();
  if (!LOCAL_AV || LOCAL_AV.estado === 'reabastecido') LOCAL_AV = { id: 'local' + now, tipo: 'adelantada', estado: 'confirmado', nivel: S.tank1, creado: now, llega: now };
  if (LOCAL_AV.estado !== 'en_sitio') localLlegar(LOCAL_AV, now);
}
// Refleja en el modelo el aviso al proveedor (paquete ESP32 → servidor → proveedor, y su respuesta)
// y la visita: el camión llega, el repartidor conecta la manguera y el depósito se llena.
function verAviso(a, extra = {}) {
  verVisita(a, extra.llenando);
  const est = a ? a.estado : '';
  if (a && a.id !== SUP.id) { SUP.id = a.id; SUP.estado = ''; } // aviso nuevo
  if (est !== SUP.estado) {
    const pctTxt = a ? `${f0(a.nivel * 100)} %` : '';
    if (est === 'enviado') {
      sendPacket(ESP, CLOUD, 0xf2a516, 1.0);
      setTimeout(() => sendPacket(CLOUD, SUPPLIER, 0xf2a516, 1.1), 1000);
      addLog({ alert: true, text: `Nivel bajo (${pctTxt}): el ESP32 avisó al servidor y el servidor escribió al proveedor por WhatsApp y correo` });
      avisoCaption('Aviso enviado al proveedor', `El sensor marcó ${pctTxt} en el depósito principal. El ESP32 lo reportó al servidor y el servidor le escribió al proveedor (WhatsApp y correo). El administrador lo ve en su panel.`);
    } else if (est === 'confirmado') {
      sendPacket(SUPPLIER, CLOUD, 0x4cc68c, 1.1);
      addLog({ alert: true, text: 'El proveedor confirmó el aviso: va en camino con el camión (llega en ~40 min)' });
      avisoCaption('El proveedor va en camino', 'Confirmó por WhatsApp: llega en unos 40 minutos. Si no quieres esperar, usa «Adelantar llegada».');
    } else if (est === 'en_sitio') {
      addLog({ alert: true, text: `Llegó el proveedor (${a.tipo === 'programada' ? 'visita programada' : a.tipo === 'adelantada' ? 'visita adelantada' : 'por el aviso'}): dispensador en mantenimiento mientras rellena` });
      avisoCaption('Llegó el proveedor de agua', 'El dispensador entra en mantenimiento. El repartidor conecta la manguera en la toma de llenado y el sensor ultrasónico mide cómo sube el nivel.');
    } else if (est === 'reabastecido') {
      addLog({ alert: true, text: 'Depósito principal lleno: el proveedor desconectó la manguera y el dispensador vuelve a vender' });
      avisoCaption('Depósito reabastecido', 'El sensor marcó lleno: se cerró la visita, terminó el mantenimiento y el dispensador vuelve a vender.');
    }
    SUP.estado = est;
  }
  const llega = a && a.llega_en_s != null ? a.llega_en_s : 0;
  if (SUP.llega !== llega || SUP.painted !== est) { SUP.llega = llega; SUP.painted = est; SUP.paint(); }
}
function avisoCaption(title, text) {
  if (S.running || S.manual || (S.live && LIVE.phase === 'dispensing')) return; // no interrumpe una explicación ni una venta
  $('#capStep').textContent = 'Proveedor de agua'; $('#capTitle').textContent = title; $('#capText').textContent = text;
  // la cámara muestra el aviso (ESP32 → servidor → proveedor) o la visita (camión y toma de llenado)
  if (!title.startsWith('Depósito') && !title.startsWith('No se pudo')) camTo(title.startsWith('Llegó') || VIS.fase ? 'abasto' : 'aviso');
}
function physicsDemo(dt) {
  if (S.active.bomba1 && !USO.activo) {
    const ml = H.caudalBomba1Lmin * 1000 / 60 * dt;
    const avail = S.tank1 * H.depositoPrincipalL * 1000;
    const mv = Math.min(ml, avail);
    const v2Antes = S.tank2 * H.depositoSecundarioL * 1000;
    S.tank1 = Math.max(0, S.tank1 - mv / (H.depositoPrincipalL * 1000));
    S.tank2 = Math.min(1, S.tank2 + mv / (H.depositoSecundarioL * 1000));
    if (mv > 0 && v2Antes + mv > 0) {
      S.temp = (v2Antes * S.temp + mv * RF.tempAmbiente) / (v2Antes + mv);
    }
  }
  if (flowing() && !USO.activo) {
    const ml = H.caudalSalidaLmin * 1000 / 60 * dt;
    S.realML += ml; S.tank2 = Math.max(0, S.tank2 - ml / (H.depositoSecundarioL * 1000));
    S.sensorML = S.realML / (1 + S.err);
    if (S.sensorML >= S.targetML) {
      S.sensorML = S.targetML; S.realML = S.targetML * (1 + S.err);
      S.active.bomba2 = false; S.active.valvula = false; S.cutoff = true;
    }
    S.pulses = Math.floor(S.sensorML / 1000 * H.pulsosPorLitro);
  }
  if (S.refilling) { S.tank1 = Math.min(1, S.tank1 + 0.22 * dt); if (S.tank1 >= 1) S.refilling = false; }
  // Termostato del sistema de enfriamiento (enciende a ≥ 9.5 °C, apaga a 8.0 °C, corte anticongelante a 2 °C)
  if (UI.cold && S.tank2 > 0.10 && S.temp > RF.tempMinima) {
    if (!S.active.compresor && S.temp >= RF.tempObjetivo + RF.histeresis) {
      S.active.compresor = true; pulseCtrl();
    } else if (S.active.compresor && S.temp <= RF.tempObjetivo) {
      S.active.compresor = false; pulseCtrl();
    }
  } else {
    S.active.compresor = false;
  }
  if (S.active.compresor) {
    S.temp = Math.max(RF.tempObjetivo - 0.1, RF.tempMinima, S.temp - RF.tasaEnfriamientoCps * dt);
  } else {
    const gain = UI.cold ? RF.tasaCalentamientoCps : RF.tasaCalentamientoCps * 6;
    S.temp += (RF.tempAmbiente - S.temp) * Math.min(1, gain * dt * 0.25);
  }
}

function setStep(i) {
  S.step = i;
  const lis = document.querySelectorAll('#steps li');
  lis.forEach((li, k) => { li.classList.toggle('cur', k === i); li.classList.toggle('done', i >= 0 && k < i); });
  if (i >= 0 && lis[i]) lis[i].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  if (i >= 0) {
    $('#capStep').textContent = `Paso ${i + 1} de ${CONFIG.pasos.length}`;
    $('#capTitle').textContent = CONFIG.pasos[i].titulo;
    $('#capText').textContent = CONFIG.pasos[i].detalle;
  } else idleCaption();
}
function idleCaption() {
  if (S.live) return liveCaption();
  $('#capStep').textContent = 'En reposo';
  $('#capTitle').textContent = 'Pantalla de educación ambiental';
  $('#capText').textContent = 'Elige un volumen abajo para ver el ciclo completo, o toca un número de arriba para explicarlo paso a paso. Haz clic en cualquier pieza para ver qué hace.';
}
function tapAt(x, y) { S.tap = { x, y, t0: performance.now() }; }

async function runCycle(ml) {
  if (S.running || USO.activo) return;
  if (S.maint) { $('#capStep').textContent = 'Mantenimiento'; $('#capTitle').textContent = 'El dispensador está en mantenimiento'; $('#capText').textContent = 'No vende mientras dure. Termina el mantenimiento (o espera a que el proveedor llene el depósito) para comprar.'; return; }
  if (S.tank1 < 0.05) { S.screen = 'oos'; $('#capStep').textContent = 'Alerta'; $('#capTitle').textContent = 'Depósito principal vacío'; $('#capText').textContent = 'El ESP32 bloquea la venta hasta reabastecer. Usa «Reabastecer».'; return; }
  S.running = true; refreshButtons();
  try {
    S.cutoff = false; S.realML = 0; S.sensorML = 0; S.pulses = 0; S.authorized = false; S.valStage = 0; S.qrScanned = false; S.selML = 0;
    // 1
    await paso(0); camTo('screen'); S.screen = 'idle';
    if (ml) { await wait(0.8); tapAt(498, 438); }
    await wait(1.0);
    // 2
    await paso(1); S.screen = 'qr'; S.phoneOn = true; S.phone = 'home'; camTo('qr');
    await wait(1.2); S.phone = 'scan'; await wait(2.2);
    sendPacket(PHONE_POS, CLOUD, 0x38c1d7); await wait(0.9);
    sendPacket(CLOUD, ESP, 0x38c1d7); await wait(0.9);
    S.qrScanned = true; S.phone = 'login'; await wait(1.8);
    // 3
    await paso(2); S.screen = 'select'; camTo('screen');
    if (ml) {
      await wait(1.4);
      const i = CONFIG.volumenes.findIndex(v => v.ml === ml); const R = SEL_RECT(Math.max(0, i));
      tapAt(R.x + R.w / 2, R.y + R.h / 2); S.selML = ml;
    } else {
      ml = await new Promise((res, rej) => { S.choice = res; const tok = S.token; waiters.push({ fn: () => false, res: () => {}, rej, tok }); });
      S.choice = null; S.selML = ml;
    }
    await wait(1.0);
    // 4
    await paso(3); S.screen = 'validate'; S.phone = 'confirm'; camTo('net');
    sendPacket(ESP, CLOUD, 0x38c1d7); await wait(1.2);
    S.phone = 'paying'; await wait(0.5); sendPacket(PHONE_POS, CLOUD, 0x38c1d7);
    S.valStage = 1; await wait(0.9);
    S.saldo = Math.max(0, S.saldo - priceOf(ml)); S.phone = 'paid'; S.valStage = 2; await wait(0.9);
    // 5
    await paso(4); sendPacket(CLOUD, ESP, 0x4cc68c, 1.0); await wait(1.0);
    S.valStage = 3; S.authorized = true; await wait(1.2);
    S.screen = 'place'; camTo('dispense'); S.bottleIn = true; bottle.visible = true; bottleWater.scale.y = 0.0001;
    await wait(2.2);
    // 6
    await paso(5); S.targetML = ml; S.err = (Math.random() * 2 - 1) * H.errorMaxSimulado;
    if (S.tank2 < 0.97) {
      S.screen = 'prep'; camTo('transfer'); pulseCtrl(); S.active.bomba1 = true;
      await until(() => S.tank2 >= 0.995 || S.tank1 <= 0.001); S.active.bomba1 = false; pulseCtrl(); await wait(0.6);
    }
    camTo('dispense'); S.screen = 'dispense'; S.phone = 'dispense';
    pulseCtrl(); S.active.uv = true; await wait(0.6);
    pulseCtrl(); S.active.bomba2 = true; S.active.valvula = true;
    await wait(1.0);
    // 7
    await paso(6); camTo('flow');
    await until(() => S.sensorML >= S.targetML * 0.85 || S.cutoff);
    // 8
    await paso(7); camTo('dispense');
    await until(() => S.cutoff);
    // 9
    await paso(8); pulseCtrl(); await wait(0.5); S.active.uv = false; await wait(0.6);
    S.screen = 'done';
    await wait(1.0);
    // 10
    await paso(9); camTo('net');
    registerOp();
    sendPacket(ESP, CLOUD, 0x4cc68c, 1.0); await wait(1.0); sendPacket(CLOUD, PHONE_POS, 0x4cc68c, 0.9);
    S.phone = 'done'; await wait(3.4);
    S.bottleIn = false; await wait(1.4);
  } catch (e) {
    if (!e.cancel) console.error(e);
  } finally {
    ['bomba1', 'bomba2', 'valvula', 'uv'].forEach(k => S.active[k] = false); // el compresor lo maneja el termostato
    S.running = false; S.choice = null; S.bottleIn = false; S.phoneOn = false; S.phone = 'home';
    S.manual = false; S.paused = false; S.ff = false; showPresenter();
    if (!S.live) { S.screen = S.tank1 < 0.05 ? 'oos' : 'idle'; setStep(-1); }
    refreshButtons();
    if (UI.guide && !S.auto) camTo('general');
  }
}
function pulseCtrl() { wires.ctrl.heat = 1; addOneShot(W.ctrl, 0x6dffb4); }
const oneShots = [];
function addOneShot(curve, color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  scene.add(m); oneShots.push({ m, curve, t: 0, dur: 0.6 });
}
function registerOp() {
  const ml = S.targetML, real = S.realML;
  const bot = ml / CONFIG.botellaRefML;
  S.usos++; S.litros += real / 1000; S.botellas += bot; S.userBottles += bot;
  S.com.botellas += bot; S.com.litros += real / 1000;
  addLog({ ml, real, pulses: S.pulses, err: (real - ml) / ml * 100, bot, tank: S.tank1, temp: S.temp, price: priceOf(ml), saldo: S.saldo });
  S.lastDone = performance.now();
}
function addLog(e) {
  e.time = new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  S.log.unshift(e); if (S.log.length > 40) S.log.pop();
  renderLog(true);
  const tb = document.querySelector('.tabs button[data-tab="datos"]'); if (tb.getAttribute('aria-selected') !== 'true') tb.classList.add('ping');
}

function stopAll() {
  S.auto = false; $('#btnAuto').setAttribute('aria-pressed', 'false');
  S.token++;
}

/* ---- Modo presentación: los números de arriba se pueden tocar para explicar paso a paso ----
   Tocar el número N reproduce el ciclo hasta el paso N y lo congela ahí; tocar N+1 (o «Siguiente»)
   reproduce el siguiente paso. Si se toca un paso anterior, el ciclo se reinicia y llega rápido hasta él. */
async function paso(i) {
  if (S.manual && i > S.manualUntil) {
    S.ff = false; S.paused = true; showPresenter();
    await until(() => !S.manual || S.manualUntil >= i);
    S.paused = false;
  }
  S.ff = S.manual && i < S.manualUntil; // los pasos intermedios pasan rápido
  setStep(i); showPresenter();
}
async function irAPaso(k) {
  if (S.live) {
    // En vivo los pasos siguen las compras reales: para explicar, se pasa al modo demostración.
    if (LIVE.phase === 'dispensing' || LIVE.buying) {
      $('#capStep').textContent = 'Modo en vivo';
      $('#capTitle').textContent = 'Hay una compra real en curso';
      $('#capText').textContent = 'Espera a que termine para explicar paso a paso.';
      return;
    }
    await setMode('demo');
  }
  k = Math.max(0, Math.min(CONFIG.pasos.length - 1, k));
  S.auto = false; $('#btnAuto').setAttribute('aria-pressed', 'false');
  if (S.running && k < S.step) { // volver atrás: reiniciar el ciclo
    S.manual = false; S.token++;
    while (S.running) await new Promise((r) => setTimeout(r, 40));
  }
  S.manual = true; S.manualUntil = k;
  if (!S.running) runCycle(S.selML || 500);
  showPresenter();
}
function showPresenter() {
  const box = document.getElementById('presenter'); if (!box) return;
  box.hidden = !S.manual;
  if (!S.manual) return;
  const n = S.step + 1, total = CONFIG.pasos.length;
  $('#presTxt').textContent = S.paused
    ? (n < total ? `Pausa en el paso ${n} de ${total}. Toca el ${n + 1} o «Siguiente» para continuar.` : `Último paso (${total}).`)
    : S.ff ? `Avanzando hasta el paso ${S.manualUntil + 1}…` : `Reproduciendo el paso ${Math.max(1, n)} de ${total}…`;
  $('#presPrev').disabled = S.step <= 0;
  $('#presNext').disabled = !S.paused || n >= total;
}
async function autoLoop() {
  if (S.autoLoopOn) return; S.autoLoopOn = true;
  const seq = CONFIG.volumenes.map(v => v.ml); let i = 0;
  try {
    while (S.auto) {
      if (S.tank1 < 0.05) { S.refilling = true; }
      if (!S.running) { await runCycle(seq[i % seq.length]); i++; }
      if (!S.auto) break;
      try { await wait(3); } catch (e) { break; }
    }
  } finally { S.autoLoopOn = false; }
}
function handleScreenTap(x, y) {
  const h = hits.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (!h) return;
  tapAt(x, y);
  if (h.act === 'start' && !S.running) runCycle(null);
  else if (h.act.startsWith('sel:') && S.choice) { const ml = +h.act.slice(4); S.selML = ml; S.choice(ml); }
}
SCR.cv.addEventListener('click', ev => {
  const r = SCR.cv.getBoundingClientRect();
  handleScreenTap((ev.clientX - r.left) / r.width * 640, (ev.clientY - r.top) / r.height * 480);
});

/* ==========================================================================
   CÁMARA, SELECCIÓN, ETIQUETAS
   ========================================================================== */
const CAMS = {
  general: { p: [14.5, 11, 21], t: [0.4, 6.4, 0] },
  screen: { p: [4.4, 7.7, 7.6], t: [1.9, 6.9, 1.9] },
  qr: { p: [6.4, 8.4, 9.2], t: [2.8, 7.0, 2.6] },
  net: { p: [13, 14.5, 19], t: [1.4, 10.2, 0.6] },
  transfer: { p: [6.8, 9.4, 9.4], t: [-0.6, 6.4, -0.6] },
  dispense: { p: [3.8, 4.6, 8.6], t: [-0.8, 2.7, 0.4] },
  flow: { p: [2.8, 4.8, 6.2], t: [-1.0, 3.3, 0.6] },
  cooling: { p: [8.8, 5.2, 7.6], t: [0.8, 3.2, 0.1] },
  aviso: { p: [10.5, 15.5, 18.5], t: [3.0, 11.6, 0.4] }, // ESP32 → servidor → proveedor
  abasto: { p: [6.5, 19.0, 40.0], t: [-6.5, 1.0, 2.5] }, // camión del proveedor y la toma de llenado (arriba del recuadro)
  // vistas rápidas (botones de la cámara)
  frente: { p: [2.0, 7.5, 15.5], t: [0.8, 6.2, 0] },
  lado: { p: [-15.5, 9.5, 3.5], t: [-1.2, 6.8, 0] },
  atras: { p: [-5.5, 8.5, -16], t: [0, 5.5, 0] },
  arriba: { p: [0.6, 31, 5.5], t: [0.4, 5, 0] },
  campus: { p: [42, 30, 64], t: [-2, 5, 4] },
  fila: { p: [24, 17, 44], t: [0, 4, 9] },     // simulación de uso: la fila de estudiantes y la plaza
};
let camGoal = null;
function camTo(name) { if (!UI.guide) return; const c = CAMS[name]; camGoal = { p: new THREE.Vector3(...c.p), t: new THREE.Vector3(...c.t) }; }
controls.addEventListener('start', () => { camGoal = null; });

// "Reducir movimiento" del sistema: se escucha en vivo (no sólo al cargar).
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let noMotion = RM.matches, guideTouched = false;
const UI = { guide: !noMotion, wires: true, labels: true, panels: true, cold: true, explode: false, hud: true };
$('#tgGuide').checked = UI.guide;
RM.addEventListener('change', e => {
  noMotion = e.matches;
  if (noMotion) camGoal = null;                       // detener cualquier viaje de cámara en curso
  if (!guideTouched) { UI.guide = !noMotion; $('#tgGuide').checked = UI.guide; } // respeta la elección manual
});
let selected = null, hovered = null;
const raycaster = new THREE.Raycaster(); const ndc = new THREE.Vector2();
function pick(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const objs = [];
  scene.traverseVisible(o => { if ((o.isMesh || o.isSprite) && o.userData.partId) objs.push(o); });
  const hitsR = raycaster.intersectObjects(objs, false);
  const solid = hitsR.find(h => !h.object.userData.pickThrough);
  return solid || hitsR[0] || null;
}
let downAt = null;
canvas.addEventListener('pointerdown', ev => { downAt = { x: ev.clientX, y: ev.clientY }; });
canvas.addEventListener('pointerup', ev => {
  if (!downAt || Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 6) return;
  const h = pick(ev);
  if (h && h.object === screenMesh && h.uv) { handleScreenTap(h.uv.x * 640, (1 - h.uv.y) * 480); return; }
  if (h) selectPart(h.object.userData.partId, true);
});
let hoverT = 0;
canvas.addEventListener('pointermove', ev => {
  const now = performance.now(); if (now - hoverT < 60) return; hoverT = now;
  const h = pick(ev); hovered = h ? h.object.userData.partId : null;
  canvas.style.cursor = hovered ? 'pointer' : 'grab';
});
canvas.addEventListener('pointerleave', () => { hovered = null; });
// Doble clic: acercarse al punto que se tocó (sirve para ver rincones difíciles)
canvas.addEventListener('dblclick', (ev) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(scene.children, true).find((h) => h.object.visible && h.object.isMesh && !h.object.userData.pickThrough);
  if (!hit) return;
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = Math.max(4, Math.min(14, camera.position.distanceTo(hit.point) * 0.45));
  camGoal = { p: hit.point.clone().add(dir.multiplyScalar(dist)), t: hit.point.clone() };
});
// Vistas rápidas de la cámara (funcionan aunque la cámara guiada esté apagada)
$('#camVistas').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-vista]'); if (!b) return;
  const c = CAMS[b.dataset.vista]; camGoal = { p: new THREE.Vector3(...c.p), t: new THREE.Vector3(...c.t) };
});

function selectPart(id, focus = true) {
  selected = id; renderPartDetail(); openTab('piezas');
  if (focus) {
    const p = parts[id]; if (!p) return;
    const c = p.center.clone().add(p.group.position);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const dist = Math.max(3.2, Math.min(14, p.size * 1.6));
    camGoal = { p: c.clone().add(dir.multiplyScalar(dist)), t: c };
  }
}

const labelsEl = $('#labels'); const labelEls = {};
for (const pz of CONFIG.piezas) {
  if (!parts[pz.id]) continue;
  const b = document.createElement('button'); b.className = 'lbl'; b.textContent = pz.corto; b.type = 'button';
  b.addEventListener('click', () => selectPart(pz.id, true));
  b.addEventListener('mouseenter', () => { hovered = pz.id; }); b.addEventListener('mouseleave', () => { hovered = null; });
  labelsEl.appendChild(b); labelEls[pz.id] = b;
}
const tmpV = new THREE.Vector3();
const labelW = {};
function updateLabels(w, h) {
  // Prioridad: seleccionada > activa > señalada > resto (más cerca de la cámara primero)
  const cand = [];
  for (const [id, el] of Object.entries(labelEls)) {
    const p = parts[id];
    const vis = UI.labels && p.visible();
    if (!vis) { el.hidden = true; continue; }
    tmpV.copy(p.anchor).add(p.group.position);
    const dist = tmpV.distanceTo(camera.position);
    tmpV.project(camera);
    if (tmpV.z > 1 || tmpV.x < -1.1 || tmpV.x > 1.1 || tmpV.y < -1.1 || tmpV.y > 1.1) { el.hidden = true; continue; }
    const pr = (selected === id ? 1000 : 0) + (isActive(id) ? 500 : 0) + (hovered === id ? 300 : 0) - dist;
    cand.push({ id, el, x: (tmpV.x + 1) / 2 * w, y: (1 - tmpV.y) / 2 * h, pr });
  }
  cand.sort((a, b) => b.pr - a.pr);
  const placed = [];
  for (const c of cand) {
    if (!labelW[c.id]) { c.el.hidden = false; labelW[c.id] = c.el.offsetWidth || 90; }
    const lw = labelW[c.id], lh = 22;
    const r = { x0: c.x - lw / 2, x1: c.x + lw / 2, y0: c.y - lh, y1: c.y };
    const clash = placed.some(q => r.x0 < q.x1 + 2 && r.x1 > q.x0 - 2 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
    if (clash && c.pr < 250) { c.el.hidden = true; continue; }
    placed.push(r);
    c.el.hidden = false;
    c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) translate(-50%,-100%)`;
    c.el.classList.toggle('sel', selected === c.id);
    c.el.classList.toggle('on', isActive(c.id) && selected !== c.id);
    c.el.classList.toggle('act', hovered === c.id && selected !== c.id);
  }
}
function isActive(id) {
  const a = S.active;
  return (id === 'bomba1' && a.bomba1) || (id === 'bomba2' && a.bomba2) || (id === 'valvula' && a.valvula) || (id === 'uv' && a.uv) ||
    (id === 'flujo' && flowing()) || (id === 'reles' && anyLoad()) || (id === 'boquilla' && flowing()) || (id === 'tuberias' && (flowing() || a.bomba1)) ||
    (a.compresor && coldPartIds.includes(id));
}

/* ==========================================================================
   BUCLE DE ANIMACIÓN
   ========================================================================== */
const cA = new THREE.Color(0x38c1d7), cSel = new THREE.Color(0x19b3cf), cBlack = new THREE.Color(0);
const ACTCOL = { bomba1: 0x2a8cff, bomba2: 0x2a8cff, valvula: 0x2fd27a, uv: 0x8a5cff, flujo: 0xffd23f, reles: 0xff8a3d, boquilla: 0x2aa8f2, tuberias: 0x2aa8f2, compresor: 0xff6b35, condensador: 0xf59e0b, deposito_refrig: 0x38bdf8, valvula_exp: 0x22d3ee, evaporador: 0x38e8ff, tuberias_cobre: 0x38c1d7 };
let last = performance.now(), uiAcc = 0, rotorSpeed = 0;
const vMat = new THREE.Matrix4(), vScale = new THREE.Vector3(), vQuat = new THREE.Quaternion();
let cw = 0, ch = 0;
function resize() {
  const r = view.getBoundingClientRect(); cw = Math.max(1, r.width); ch = Math.max(1, r.height);
  renderer.setSize(cw, ch, false); camera.aspect = cw / ch;
  // En vistas estrechas se abre el campo de visión para que quepa el prototipo
  camera.fov = camera.aspect < 1.25 ? Math.min(62, 38 * 1.25 / camera.aspect) : 38;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view); resize();

function frame(now) {
  const dtR = Math.min(0.1, (now - last) / 1000); last = now;
  // En el modo presentación la simulación se congela en cada pausa y se adelanta (×6) al saltar pasos.
  const dt = S.paused ? 0 : dtR * S.speed * (S.ff ? 6 : 1); const t = now / 1000;
  physics(dt); pumpWaiters();
  updateVisita(); // la visita del proveedor va con el reloj real
  usoFrame();     // simulación de uso (si está activa)

  // niveles
  water1.scale.y = Math.max(0.0001, S.tank1 * T1.innerH);
  water2.scale.y = Math.max(0.0001, S.tank2 * T2.innerH);
  floatMesh.position.y = Math.max(5.05, Math.min(6.7, T2.y0 + 0.05 + S.tank2 * T2.innerH - 0.06));
  // bombas
  for (const id of ['bomba1', 'bomba2']) {
    const on = S.active[id];
    pumpFans[id].rotation.x += (on ? 40 : 0) * dtR;
    pumpBodies[id].position.set(on ? (Math.random() - 0.5) * 0.012 : 0, on ? (Math.random() - 0.5) * 0.012 : 0, 0);
  }
  // válvula
  plunger.position.y += ((S.active.valvula ? 4.46 : 4.4) - plunger.position.y) * Math.min(1, dtR * 18);
  valveLed.material.color.set(S.active.valvula ? 0x3dff8a : 0x5a1f1f);
  // UV
  const uvOn = S.active.uv ? 1 : 0;
  uvLight.intensity += ((uvOn ? 3.2 + Math.sin(t * 30) * 0.15 : 0) - uvLight.intensity) * Math.min(1, dtR * 10);
  uvWindow.material.emissiveIntensity += ((uvOn ? 2.6 : 0.05) - uvWindow.material.emissiveIntensity) * Math.min(1, dtR * 10);
  // rotor
  rotorSpeed += ((flowing() ? 26 : 0) - rotorSpeed) * Math.min(1, dtR * 4); rotor.rotation.y += rotorSpeed * dt;
  // relés + SSR
  ['bomba1', 'bomba2', 'valvula', 'uv', 'compresor'].forEach((k, i) => relayLeds[i].material.color.set(S.active[k] ? (i === 4 ? 0x38e8ff : 0xff3b3b) : (i === 4 ? 0x163842 : 0x4a1515)));
  // enfriamiento: compresor, ventilador del condensador, TXV y tinte del agua fría
  const cOn = S.active.compresor;
  compBodyGroup.position.set(cOn ? (Math.random() - 0.5) * 0.014 : 0, cOn ? (Math.random() - 0.5) * 0.01 : 0, 0);
  condFan.rotation.x += (cOn ? 24 : 0) * dtR;
  txvLed.material.color.set(cOn ? 0x4de8ff : 0x1b3a44);
  const coldFrac = Math.max(0, Math.min(1, (RF.tempAmbiente - S.temp) / (RF.tempAmbiente - RF.tempObjetivo)));
  water2.material.color.setRGB(0.165 - coldFrac * 0.075, 0.596 + coldFrac * 0.16, 0.831 + coldFrac * 0.15);
  // explosión
  S.exploded += ((UI.explode ? 1 : 0) - S.exploded) * Math.min(1, dtR * 4);
  const k = S.exploded, ke = k * k * (3 - 2 * k);
  for (const p of Object.values(parts)) p.group.position.copy(p.explode).multiplyScalar(ke);
  const fade = 1 - ke;
  pipesGroup.visible = fade > 0.03;
  for (const m of parts.tuberias.mats) m.opacity = 0.42 * fade;
  wiresGroup.visible = UI.wires && fade > 0.03;
  for (const w of Object.values(wires)) { w.mat.opacity = fade; w.mat.transparent = fade < 0.999; }
  uvLight.position.set(-2.25, 2.2, -0.4).add(parts.uv.group.position);
  // flujo de partículas
  for (const f of flows) {
    const on = f.on() && fade > 0.9;
    f.im.visible = on; if (!on) continue;
    f.off = (f.off + dt * f.speed / f.len) % 1;
    for (let i = 0; i < f.n; i++) {
      const u = (i / f.n + f.off) % 1; const p = f.curve.getPointAt(u);
      vScale.setScalar(f.size); vMat.compose(p, vQuat, vScale); f.im.setMatrixAt(i, vMat);
    }
    f.im.instanceMatrix.needsUpdate = true;
  }
  // brillo de cables
  for (const [w, kk] of POW) wires[w].heat = S.active[kk] ? 0.9 + Math.sin(t * 8) * 0.1 : 0;
  wires.fw.heat = flowing() ? 0.7 : 0;
  for (const s of ['us', 'fl', 'tp']) { if (sensorPulse[s] > 0) { wires[s].heat = sensorPulse[s]; sensorPulse[s] = Math.max(0, sensorPulse[s] - dt * 1.4); if (sensorPulse[s] > 0.97) addOneShot(W[s], 0xffe27a); } else wires[s].heat = 0; }
  wires.ctrl.heat = Math.max(0, wires.ctrl.heat - dtR * 1.5);
  wires.mains.heat = 0; wires.feed.heat = 0; wires.v12.heat = anyLoad() ? 0.6 : 0;
  // envase
  const bz = S.bottleIn ? BOT.z : 5.5;
  bottle.position.z += (bz - bottle.position.z) * Math.min(1, dtR * 3);
  if (!S.bottleIn && bottle.position.z > 5.3) bottle.visible = false;
  const fillH = Math.max(0.0001, BOT.fillH * Math.min(1.05, S.realML / BOT.capML));
  bottleWater.scale.y = S.bottleIn || bottle.visible ? fillH : 0.0001;
  if (!S.bottleIn && !S.running) S.realML = 0;
  const fl = flowing();
  stream.visible = fl; splash.visible = fl;
  if (fl) {
    const surf = BOT.y0 + 0.06 + fillH;
    stream.scale.set(1 + Math.sin(t * 40) * 0.08, Math.max(0.01, 3.26 - surf), 1 + Math.cos(t * 37) * 0.08);
    splash.position.set(BOT.x, surf + 0.02, BOT.z); const sp = (t * 3) % 1; splash.scale.setScalar(0.6 + sp * 1.4); splash.material.opacity = 0.8 * (1 - sp);
  }
  // celular
  const ps = S.phoneOn ? 1 : 0.001;
  phoneGroup.scale.setScalar(phoneGroup.scale.x + (ps - phoneGroup.scale.x) * Math.min(1, dtR * 6));
  phoneGroup.position.y = 6.9 + Math.sin(t * 1.6) * 0.06;
  // paquetes
  for (let i = packets.length - 1; i >= 0; i--) {
    const pk = packets[i]; pk.t += dt / pk.dur;
    if (pk.t >= 1) { scene.remove(pk.m); pk.m.geometry.dispose(); packets.splice(i, 1); continue; }
    pk.m.position.copy(pk.curve.getPoint(pk.t)); pk.m.scale.setScalar(0.8 + Math.sin(pk.t * Math.PI) * 0.6);
  }
  for (let i = oneShots.length - 1; i >= 0; i--) {
    const o = oneShots[i]; o.t += dt / o.dur;
    if (o.t >= 1 || !UI.wires || fade < 0.9) { scene.remove(o.m); oneShots.splice(i, 1); continue; }
    o.m.position.copy(o.curve.getPointAt(Math.min(1, o.t)));
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.t += dt / r.dur;
    if (r.t >= 1) { scene.remove(r.m); rings.splice(i, 1); continue; }
    if (r.t < 0) { r.m.visible = false; continue; }
    r.m.visible = true;
    if (r.kind === 'wifi') { r.m.position.copy(ESP).add(parts.pantalla.group.position); r.m.lookAt(camera.position); r.m.scale.setScalar(1 + r.t * 5); r.m.material.opacity = 0.9 * (1 - r.t); }
    else { const surf = T1.y0 + 0.06 + S.tank1 * T1.innerH; r.m.position.y = (US.y + parts.nivel1.group.position.y) - r.t * (US.y - surf) ; r.m.position.x = US.x + parts.tanque1.group.position.x; r.m.scale.setScalar(1 + r.t * 3); r.m.material.opacity = 0.9 * (1 - r.t * 0.8); r.m.visible = ke < 0.1; }
  }
  // brillo de piezas
  for (const p of Object.values(parts)) {
    let col = cBlack, I = 0;
    if (isActive(p.id)) { col = new THREE.Color(ACTCOL[p.id] || 0x38c1d7); I = 0.35 + Math.sin(t * 6) * 0.12; }
    if (p.id === 'temp' && sensorPulse.tp > 0) { col = new THREE.Color(0xffd23f); I = sensorPulse.tp * 0.6; }
    if (p.id === 'nivel1' && sensorPulse.us > 0) { col = new THREE.Color(0xffd23f); I = sensorPulse.us * 0.5; }
    if (p.id === 'pantalla' && wires.ctrl.heat > 0) { col = new THREE.Color(0x6dffb4); I = wires.ctrl.heat * 0.4; }
    if (hovered === p.id && I < 0.25) { col = cA; I = 0.25; }
    if (selected === p.id) { col = cSel; I = Math.max(I, 0.45 + Math.sin(t * 4) * 0.1); }
    if (p.id === 'proteccion') continue;
    for (const m of p.mats) { m.emissive.copy(col); m.emissiveIntensity = I; }
  }
  for (const w of Object.values(wires)) {
    let I = w.heat, col = w.glow;
    if (selected === 'proteccion') { I = Math.max(I, 0.35); }
    else if (hovered === 'proteccion') I = Math.max(I, 0.2);
    w.mat.emissive.copy(I > 0 ? col : cBlack); w.mat.emissiveIntensity = I;
  }
  for (const m of panelsMeshes) m.visible = UI.panels;
  for (const id of coldPartIds) {
    parts[id].group.visible = id === 'tuberias_cobre' ? (UI.cold && fade > 0.03) : UI.cold;
  }
  wires.ch5.mesh.visible = UI.cold;
  // cámara guiada
  if (camGoal) {
    const a = noMotion ? 1 : 1 - Math.exp(-dtR * 2.4); // con movimiento reducido la cámara salta sin animar
    camera.position.lerp(camGoal.p, a); controls.target.lerp(camGoal.t, a);
    if (camera.position.distanceTo(camGoal.p) < 0.02 && controls.target.distanceTo(camGoal.t) < 0.02) camGoal = null;
  }
  controls.update();
  drawScreen(t); drawPhone(t);
  renderer.render(scene, camera);
  updateLabels(cw, ch);
  uiAcc += dtR; if (uiAcc > 0.2) { uiAcc = 0; updateUI(); }
  requestAnimationFrame(frame);
}

/* ==========================================================================
   PANEL / INTERFAZ HTML
   ========================================================================== */
// Cabecera
$('#brandName').textContent = CONFIG.proyecto.nombre;
$('#brandSub').textContent = CONFIG.proyecto.subtitulo;
// Línea de pasos
// Cada número es un botón: al tocarlo se explica ese paso (modo presentación).
CONFIG.pasos.forEach((p, i) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'stepbtn';
  b.title = `Paso ${i + 1}: ${p.titulo}. Tócalo para explicarlo paso a paso.`;
  b.setAttribute('aria-label', `Paso ${i + 1}: ${p.titulo}`);
  const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
  const tt = document.createElement('span'); tt.className = 't'; tt.textContent = p.titulo;
  b.append(n, tt); b.addEventListener('click', () => irAPaso(i));
  li.append(b); $('#steps').append(li);
});
$('#presPrev').addEventListener('click', () => irAPaso(S.step - 1));
$('#presNext').addEventListener('click', () => irAPaso(S.step + 1));
$('#presPlay').addEventListener('click', () => { S.manual = false; showPresenter(); }); // sigue solo hasta el final
$('#presExit').addEventListener('click', () => { S.manual = false; stopAll(); });
// Teclado del presentador: → / ← (o Av Pág / Re Pág, como un control de diapositivas)
document.addEventListener('keydown', (e) => {
  if (!S.manual || S.live || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest && e.target.closest('input, select, textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (S.paused) irAPaso(S.step + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); if (S.step > 0) irAPaso(S.step - 1); }
});
idleCaption();
// Botones de volumen
const volGrp = $('#volGrp');
for (const v of CONFIG.volumenes) {
  const b = document.createElement('button'); b.className = 'btn primary'; b.dataset.ml = v.ml; b.textContent = `${f0(v.ml)} mL`;
  b.title = `Simular la compra de ${v.ml} mL (${money0(v.precio)})`;
  b.addEventListener('click', () => {
    if (S.live) return liveBuy(v.ml);
    if (S.choice) { S.selML = v.ml; S.choice(v.ml); } else runCycle(v.ml);
  });
  volGrp.appendChild(b);
}
function refreshButtons() {
  volGrp.querySelectorAll('button').forEach(b => {
    b.disabled = S.live ? (LIVE.buying || LIVE.phase === 'dispensing' || LIVE.phase === 'oos') : (S.running && !S.choice);
    b.title = S.live ? `Comprar ${b.dataset.ml} mL con tu saldo de prueba (requiere sesión en la app)` : `Simular la compra de ${b.dataset.ml} mL`;
    if (S.maint) { b.disabled = true; b.title = 'El dispensador está en mantenimiento: no vende hasta terminar'; }
    if (USO.activo) { b.disabled = true; b.title = 'Durante la simulación de uso compran los estudiantes simulados'; }
  });
  refreshSimButtons();
}
setInterval(refreshButtons, 300);
$('#btnAuto').addEventListener('click', e => {
  S.auto = !S.auto; e.currentTarget.setAttribute('aria-pressed', String(S.auto));
  if (S.auto) autoLoop();
});
$('#btnStop').addEventListener('click', () => { stopAll(); });
// «Nivel bajo» y «Reabastecer» actúan sobre el dispensador de la plataforma (o de la demo), así el panel de
// administración y el aviso al proveedor ven lo mismo. Sin conexión, se simula sólo en el modelo.
async function simNivel(accion) {
  if (S.platform || S.live) {
    try {
      if (!LIVE.csrf && !BRIDGE) await liveSession();
      const r = await livePost(`/api/simulador/dispensadores/${encodeURIComponent(LIVE.id)}/${accion}`, {});
      if (r.dispenser) {
        const d = r.dispenser; S.tank1 = d.level_main; S.maint = d.mantenimiento || null; S.llenando = !!d.llenando;
        verAviso(d.aviso || null, d);
      }
      if (accion === 'reabastecer') { addLog({ alert: true, text: `Reabastecimiento del depósito principal (${LIVE.id})` }); if (S.screen === 'oos') S.screen = 'idle'; }
      if (accion === 'mantenimiento') addLog({ alert: true, text: `${LIVE.id} en modo mantenimiento: no vende hasta terminar` });
      if (accion === 'fin-mantenimiento') addLog({ alert: true, text: `${LIVE.id} terminó el mantenimiento: vuelve a vender` });
      return;
    } catch (e) {
      avisoCaption('No se pudo cambiar el dispensador en la plataforma', e.status === 401 || e.status === 403
        ? 'Inicia sesión para que la simulación se refleje en el panel de administración.' : (e.message || 'Intenta de nuevo.'));
      return;
    }
  }
  // Sin plataforma: sólo en el modelo
  if (accion === 'nivel-bajo') { S.refilling = false; S.tank1 = 0.14; }
  else if (accion === 'reabastecer') { S.refilling = true; if (S.screen === 'oos') S.screen = 'idle'; addLog({ alert: true, text: 'Reabastecimiento del depósito principal' }); }
  else if (accion === 'mantenimiento') S.maint = 'Mantenimiento técnico: limpieza y revisión del equipo';
  else if (accion === 'fin-mantenimiento') S.maint = null;
  else if (accion === 'adelantar') localAdelantar();
}
$('#btnLow').addEventListener('click', () => simNivel('nivel-bajo'));
$('#btnFill').addEventListener('click', () => simNivel('reabastecer'));
$('#btnMant').addEventListener('click', () => simNivel(S.maint ? 'fin-mantenimiento' : 'mantenimiento'));
$('#btnAdel').addEventListener('click', () => simNivel('adelantar'));
// Etiquetas de los botones según el estado (en refreshButtons se llama cada 300 ms)
function refreshSimButtons() {
  const bm = $('#btnMant'), ba = $('#btnAdel');
  bm.textContent = S.maint ? 'Terminar mantenimiento' : 'Mantenimiento'; bm.setAttribute('aria-pressed', String(!!S.maint));
  const enCamino = SUP.estado === 'enviado' || SUP.estado === 'confirmado';
  ba.textContent = enCamino ? 'Adelantar llegada' : 'Llamar al proveedor ya';
  ba.disabled = SUP.estado === 'en_sitio';
  ba.title = enCamino ? 'El proveedor viene en camino (~40 min): hazlo llegar ahora sin esperar' : 'Simula que llega la visita del proveedor ahora (sin esperar la visita programada)';
}
// Simula que llega agua nueva a temperatura ambiente al depósito frío: el termostato enciende el compresor y la enfría a 8 °C.
$('#btnWarm').addEventListener('click', () => { S.temp = Math.max(S.temp, RF.tempAmbiente - 2); });
$('#spd').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; S.speed = +b.dataset.sp;
  $('#spd').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
});
$('#btnCam').addEventListener('click', () => { const g = UI.guide; UI.guide = true; camTo('general'); UI.guide = g; });
$('#tgGuide').addEventListener('change', e => { guideTouched = true; UI.guide = e.target.checked; if (!UI.guide) camGoal = null; });
$('#tgExplode').addEventListener('change', e => { UI.explode = e.target.checked; if (UI.explode) { const g = UI.guide; UI.guide = true; camTo('general'); UI.guide = g; } });
$('#tgPanels').addEventListener('change', e => { UI.panels = e.target.checked; });
$('#tgWires').addEventListener('change', e => { UI.wires = e.target.checked; });
function syncLabelsUI() {
  const tg = $('#tgLabels'); if (tg) tg.checked = UI.labels;
  const btn = $('#btnLabels');
  if (btn) {
    const hidden = !UI.labels;
    btn.setAttribute('aria-pressed', String(hidden));
    btn.title = hidden ? 'Mostrar los nombres de los componentes' : 'Ocultar los nombres de los componentes';
    const txt = $('#btnLabelsTxt'); if (txt) txt.textContent = hidden ? 'Mostrar nombres' : 'Ocultar nombres';
  }
}
function syncHudUI() {
  const hidden = !UI.hud;
  view.classList.toggle('hud-hidden', hidden);
  const btn = $('#btnHud');
  if (btn) {
    btn.setAttribute('aria-pressed', String(hidden));
    btn.setAttribute('aria-label', hidden ? 'Mostrar vistas e información del visor' : 'Ocultar vistas e información del visor');
    btn.title = hidden ? 'Mostrar vistas rápidas, pasos e información del visor' : 'Ocultar vistas rápidas, pasos e información en vivo';
  }
}
$('#tgLabels').addEventListener('change', e => { UI.labels = e.target.checked; syncLabelsUI(); });
if ($('#btnLabels')) $('#btnLabels').addEventListener('click', () => { UI.labels = !UI.labels; syncLabelsUI(); });
if ($('#btnHud')) $('#btnHud').addEventListener('click', () => { UI.hud = !UI.hud; syncHudUI(); });
syncLabelsUI(); syncHudUI();
$('#tgCold').addEventListener('change', e => {
  UI.cold = e.target.checked;
  if (!UI.cold) S.active.compresor = false;
  else { const g = UI.guide; UI.guide = true; camTo('cooling'); UI.guide = g; }
  renderEnergy();
});

// Pestañas
function openTab(name) {
  document.querySelectorAll('.tabs button').forEach(b => { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); if (on) b.classList.remove('ping'); });
  document.querySelectorAll('.tabbody').forEach(s => s.hidden = s.id !== 'tab-' + name);
  try { localStorage.setItem('aquavida-tab', name); } catch (e) { }
  if (name === 'energia') drawChartsSoon();
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openTab(b.dataset.tab); });
try { const t0 = localStorage.getItem('aquavida-tab'); if (t0) openTab(t0); } catch (e) { }

// Piezas
const ACT_POWER = { bomba1: EN.bomba1W, bomba2: EN.bomba2W, valvula: EN.valvulaW, uv: EN.uvW, pantalla: EN.esp32W, reles: EN.releW, compresor: EN.compresorW, condensador: EN.ventiladorCondW };
function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
function statusPill(e) { const cls = e === 'Cotizado' ? 'q' : e === 'Estimado' ? 'e' : 'n'; return `<span class="pill ${cls}">${esc(e)}</span>`; }
function renderPartDetail() {
  const p = PART[selected];
  if (!p) {
    $('#partDetail').innerHTML = `<span class="cat">Piezas del prototipo</span><h2>Haz clic en una pieza</h2><p class="muted">Selecciona cualquier componente en el modelo 3D, en su etiqueta o en esta lista para ver qué hace, sus especificaciones, su costo y su consumo.</p>`;
  } else {
    const pw = ACT_POWER[p.id];
    $('#partDetail').innerHTML = `<span class="cat">${esc(p.cat)}</span><h2>${esc(p.nombre)}</h2>
      <p>${esc(p.que)}</p>
      <h4 class="st6">Especificaciones</h4><ul>${p.specs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      ${p.anim ? `<p class="small muted"><b>En la animación:</b> ${esc(p.anim)}</p>` : ''}
      <dl class="kv"><dt>Costo</dt><dd>${p.costo ? money0(p.costo) : '—'} ${statusPill(p.estado)}</dd>${pw ? `<dt>Potencia</dt><dd>${f2(pw)} W${p.id === 'reles' ? ' por canal' : ''}</dd>` : ''}</dl>`;
  }
  document.querySelectorAll('#partList button').forEach(b => b.classList.toggle('sel', b.dataset.id === selected));
}
{
  const cats = [...new Set(CONFIG.piezas.map(p => p.cat))];
  $('#partList').innerHTML = cats.map(c => `<div class="cathead">${esc(c)}</div>` + CONFIG.piezas.filter(p => p.cat === c).map(p => `<button type="button" data-id="${p.id}"><span>${esc(p.nombre)}</span><span>${p.costo ? money0(p.costo) : '—'}</span></button>`).join('')).join('');
  $('#partList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (coldPartIds.includes(b.dataset.id) && !UI.cold) { UI.cold = true; $('#tgCold').checked = true; renderEnergy(); } selectPart(b.dataset.id, true); } });
  renderPartDetail();
}

// Presupuesto
{
  const items = CONFIG.piezas.filter(p => p.costo > 0);
  const total = items.reduce((s, p) => s + p.costo, 0);
  const max = CONFIG.presupuestoMax;
  $('#bTotal').textContent = money0(total);
  $('#bBar').style.width = Math.min(100, total / max * 100) + '%';
  $('#bSub').textContent = `${f1(total / max * 100)} % del máximo de ${money0(max)} · margen ${money0(max - total)}`;
  const cats = [...new Set(items.map(p => p.cat))];
  let rows = '';
  for (const c of cats) {
    const its = items.filter(p => p.cat === c); const sub = its.reduce((s, p) => s + p.costo, 0);
    rows += `<tr><th colspan="2">${esc(c)}</th><th class="n">${money0(sub)}</th></tr>`;
    rows += its.map(p => `<tr><td><button type="button" class="linkish" data-id="${p.id}">${esc(p.nombre)}</button></td><td>${statusPill(p.estado)}</td><td class="n">${money0(p.costo)}</td></tr>`).join('');
  }
  const q = items.filter(p => p.estado === 'Cotizado').reduce((s, p) => s + p.costo, 0);
  $('#tBudget').innerHTML = `<thead><tr><th>Componente</th><th>Estado</th><th class="n">RD$</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td>Total</td><td></td><td class="n">${money0(total)}</td></tr></tfoot>`;
  $('#tBudget').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) selectPart(b.dataset.id, true); });
  $('#bNote').innerHTML = `Partidas cotizadas: ${money0(q)} (cámara UV, bomba de 2 L/min y cableado/interruptor). El resto incluye el estimado de los componentes base y el sistema de enfriamiento acoplado al depósito secundario (compresor, condensador, depósito de refrigerante, válvula de expansión, evaporador y tuberías de cobre). Sustituye los estimados por tus cotizaciones finales.`;
}

// Energía y ventas
const sales = { ...CONFIG.ventasPorDia };
{
  $('#salesIn').innerHTML = CONFIG.volumenes.map(v => `<label for="sv${v.ml}">Ventas de ${f0(v.ml)} mL/día<input id="sv${v.ml}" type="number" min="0" max="2000" step="1" value="${sales[v.ml] ?? 0}"></label>`).join('');
  $('#salesIn').addEventListener('input', e => { const ml = +e.target.id.slice(2); sales[ml] = Math.max(0, +e.target.value || 0); renderEnergy(); });
}
function dispTimes(liters) { return { tDisp: liters / H.caudalSalidaLmin / 60, tTrans: liters / H.caudalBomba1Lmin / 60 }; }
function energyModel(liters) {
  const { tDisp, tTrans } = dispTimes(liters);
  const tUV = tDisp + EN.uvExtraHorasDia;
  const qWhPorLitro = (4.186 * (RF.tempAmbiente - RF.tempObjetivo) / 3.6) / EN.copRefrigeracion;
  const hComp = UI.cold ? (EN.horasMantCompresorDia + (liters * qWhPorLitro) / (EN.compresorW + EN.ventiladorCondW)) : 0;
  const rows = [
    { n: 'ESP32‑S3 + pantalla 2.8″', w: EN.esp32W, h: EN.horasEncendido, fijo: true },
    { n: 'Sensores (nivel, boya, DS18B20, flujo)', w: EN.sensoresW, h: EN.horasEncendido, fijo: true },
    { n: 'Bomba principal', w: EN.bomba1W, h: tTrans },
    { n: 'Bomba secundaria', w: EN.bomba2W, h: tDisp },
    { n: 'Electroválvula', w: EN.valvulaW, h: tDisp },
    { n: 'Lámpara UV‑C', w: EN.uvW, h: tUV },
    { n: 'Bobinas de relés / SSR', w: EN.releW, h: tTrans + 2 * tDisp + tUV + hComp },
  ];
  if (UI.cold) {
    rows.push({ n: 'Compresor hermético (1/6 HP)', w: EN.compresorW, h: hComp, ac: true });
    rows.push({ n: 'Ventilador del condensador', w: EN.ventiladorCondW, h: hComp, ac: true });
  }
  rows.forEach(r => r.wh = r.w * r.h);
  const dcSub = rows.filter(r => !r.ac).reduce((s, r) => s + r.wh, 0);
  const acSub = rows.filter(r => r.ac).reduce((s, r) => s + r.wh, 0);
  const loss = dcSub * EN.perdidasFuente;
  const total = dcSub + loss + acSub;
  return { rows, sub: dcSub + acSub, loss, totalWh: total, kWhDia: total / 1000 };
}
function whPerDispense(ml) {
  const L = ml / 1000; const { tDisp, tTrans } = dispTimes(L);
  const dcWh = ((EN.bomba2W + EN.valvulaW + EN.uvW + 3 * EN.releW) * tDisp + (EN.bomba1W + EN.releW) * tTrans) * (1 + EN.perdidasFuente);
  const coolWh = UI.cold ? L * (4.186 * (RF.tempAmbiente - RF.tempObjetivo) / 3.6) / EN.copRefrigeracion : 0;
  return dcWh + coolWh;
}
function salesTotals() {
  let usos = 0, L = 0, ingreso = 0;
  for (const v of CONFIG.volumenes) { const n = sales[v.ml] || 0; usos += n; L += n * v.ml / 1000; ingreso += n * v.precio; }
  return { usos, L, ingreso, bot: L * 1000 / CONFIG.botellaRefML };
}
function hm(h) { const m = Math.round(h * 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; }
function renderEnergy() {
  const st = salesTotals(); const em = energyModel(st.L);
  // por dispensación
  $('#tPerDisp').innerHTML = `<thead><tr><th>Volumen</th><th class="n">Tiempo</th><th class="n">Energía</th><th class="n">Costo luz</th></tr></thead><tbody>` +
    CONFIG.volumenes.map(v => { const wh = whPerDispense(v.ml); const s = v.ml / 1000 / H.caudalSalidaLmin * 60; return `<tr><td>${f0(v.ml)} mL</td><td class="n">${f1(s)} s</td><td class="n">${f2(wh)} Wh</td><td class="n">RD$${(wh / 1000 * EN.tarifaKWh).toFixed(3)}</td></tr>`; }).join('') + `</tbody>`;
  // ventas
  const refills = st.L / H.depositoPrincipalL;
  $('#salesK').innerHTML = `
    <div class="kpi"><span>Litros vendidos por día</span><b>${f1(st.L)} L</b></div>
    <div class="kpi"><span>Ventas por día</span><b>${f0(st.usos)}</b></div>
    <div class="kpi"><span>Ingreso por día (saldo)</span><b>${money0(st.ingreso)}</b></div>
    <div class="kpi eco"><span>Botellas evitadas por día</span><b>${f1(st.bot)}</b></div>
    <div class="kpi"><span>Litros por mes (26 días)</span><b>${f0(st.L * 26)} L</b></div>
    <div class="kpi ${refills > 1 ? 'warn' : ''}"><span>Llenados del depósito de ${H.depositoPrincipalL} L al día</span><b>${f1(refills)}</b></div>`;
  // tabla diaria
  $('#tEnergy').innerHTML = `<thead><tr><th>Componente</th><th class="n">W</th><th class="n">Uso/día</th><th class="n">Wh/día</th></tr></thead><tbody>` +
    em.rows.map(r => `<tr><td>${esc(r.n)}</td><td class="n">${f2(r.w)}</td><td class="n">${r.fijo ? `${r.h} h` : hm(r.h)}</td><td class="n">${f1(r.wh)}</td></tr>`).join('') +
    `<tr><td>Pérdidas de la fuente (${f0(EN.perdidasFuente * 100)} %)</td><td class="n"></td><td class="n"></td><td class="n">${f1(em.loss)}</td></tr></tbody>
    <tfoot><tr><td>Total por día</td><td></td><td></td><td class="n">${f1(em.totalWh)}</td></tr>
    <tr><td>kWh por mes (30 días)</td><td></td><td></td><td class="n">${f2(em.kWhDia * 30)}</td></tr>
    <tr><td>Costo de luz por mes (RD$${EN.tarifaKWh}/kWh)</td><td></td><td></td><td class="n">${money(em.kWhDia * 30 * EN.tarifaKWh)}</td></tr>
    <tr><td>Litros por kWh (IDA‑05)</td><td></td><td></td><td class="n">${st.L > 0 ? f0(st.L / em.kWhDia) : '—'}</td></tr></tfoot>`;
  $('#eIntro').textContent = UI.cold
    ? 'AquaVida vende agua fría: el sistema de enfriamiento mantiene el depósito secundario en 8 °C y nunca la deja bajar de 2 °C (no se congela). El compresor y el ventilador del condensador representan la mayor parte de la demanda eléctrica y suben según los litros enfriados.'
    : 'Sistema de enfriamiento apagado. El consumo fijo lo ponen el ESP32 y la pantalla; las bombas, la válvula y la lámpara UV sólo consumen mientras se dispensa.';
  // comparación
  const ref = EN.referenciaCompletaKWhDia; const mx = Math.max(ref, em.kWhDia);
  $('#eCmp').innerHTML = `
    <div class="row"><span>Prototipo (${UI.cold ? 'con enfriamiento' : 'sin refrigeración'})</span><div class="bar eco"><i data-w="${em.kWhDia / mx * 100}"></i></div><span class="n">${f2(em.kWhDia)} kWh/día</span></div>
    <div class="row"><span>Referencia comercial (Tabla 5)</span><div class="bar"><i data-w="${ref / mx * 100}"></i></div><span class="n">${f2(ref)} kWh/día</span></div>`;
  $('#eCmp').querySelectorAll('i[data-w]').forEach(i => { i.style.width = `${Number(i.dataset.w)}%`; });
  const fixedWh = energyModel(0).totalWh - EN.uvExtraHorasDia * (EN.uvW + EN.releW) * (1 + EN.perdidasFuente);
  $('#eNote').textContent = UI.cold
    ? `Con ${f1(st.L)} L enfriados al día (de ${f1(RF.tempAmbiente)} °C a ${f1(RF.tempObjetivo)} °C), el sistema estima ${f2(em.kWhDia)} kWh/día. Cada litro adicional suma unos ${f1(whPerDispense(1000))} Wh entre bombeo, UV y enfriamiento (COP ${f1(EN.copRefrigeracion)}). Confirma el consumo real con un wattímetro (IDA‑04).`
    : `Con ${f1(st.L)} L al día sin refrigeración, ${f0(fixedWh / em.totalWh * 100)} % de la energía es consumo fijo (ESP32, pantalla y sensores encendidos ${EN.horasEncendido} h). Cada litro adicional suma unos ${f1(whPerDispense(1000))} Wh.`;
  drawEnergyChart(st.L);
}
function drawChartsSoon() { requestAnimationFrame(() => { renderEnergy(); }); }
function fitCanvas(cv, cssH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.max(240, cv.clientWidth || 360);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(cssH * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(cssH * dpr); cv.style.height = cssH + 'px'; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, Wd: w, Ht: cssH };
}
function drawEnergyChart(curL) {
  const cv = $('#eChart'); if (!cv.clientWidth) return; const { c, Wd, Ht } = fitCanvas(cv, 200);
  const ink = cssVar('--ink'), ink2 = cssVar('--ink-2'), line = cssVar('--line'), acc = cssVar('--accent'), eco = cssVar('--eco'), surf = cssVar('--surface');
  c.clearRect(0, 0, Wd, Ht); c.fillStyle = surf; c.fillRect(0, 0, Wd, Ht);
  const pad = { l: 48, r: 10, t: 20, b: 34 }; const pw = Wd - pad.l - pad.r, phh = Ht - pad.t - pad.b;
  const maxL = Math.max(100, Math.ceil(curL * 1.4 / 20) * 20);
  const rawMaxWh = energyModel(maxL).totalWh;
  const stepWh = rawMaxWh > 400 ? 100 : 20;
  const maxWh = Math.ceil(rawMaxWh / stepWh) * stepWh;
  const X = L => pad.l + L / maxL * pw, Y = wh => pad.t + phh - wh / maxWh * phh;
  c.font = '11px "IBM Plex Mono", monospace'; c.fillStyle = ink2; c.strokeStyle = line; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const wh = maxWh * i / 4, y = Y(wh); c.beginPath(); c.moveTo(pad.l, y); c.lineTo(Wd - pad.r, y); c.stroke(); c.textAlign = 'right'; c.fillText(f0(wh), pad.l - 6, y + 4); }
  for (let i = 0; i <= 5; i++) { const L = maxL * i / 5; c.textAlign = i === 0 ? 'left' : i === 5 ? 'right' : 'center'; c.fillText(f0(L), X(L), Ht - pad.b + 15); }
  c.textAlign = 'left'; c.fillText('Wh/día', 2, 11); c.textAlign = 'right'; c.fillText('litros vendidos por día', Wd - pad.r, Ht - 3);
  // fijo
  const base = energyModel(0).totalWh - EN.uvExtraHorasDia * (EN.uvW + EN.releW) * (1 + EN.perdidasFuente);
  c.fillStyle = cssVar('--surface-2'); c.fillRect(pad.l, Y(base), pw, pad.t + phh - Y(base));
  // área
  c.beginPath(); c.moveTo(X(0), Y(0));
  for (let i = 0; i <= 50; i++) { const L = maxL * i / 50; c.lineTo(X(L), Y(energyModel(L).totalWh)); }
  c.lineTo(X(maxL), Y(0)); c.closePath(); c.globalAlpha = 0.14; c.fillStyle = acc; c.fill(); c.globalAlpha = 1;
  c.beginPath(); for (let i = 0; i <= 50; i++) { const L = maxL * i / 50; const y = Y(energyModel(L).totalWh); i ? c.lineTo(X(L), y) : c.moveTo(X(L), y); }
  c.strokeStyle = acc; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = ink2; c.font = '11px "IBM Plex Sans", sans-serif'; c.textAlign = 'left'; c.fillText(UI.cold ? 'consumo base (electrónica + mantenimiento frío)' : 'consumo fijo (ESP32, pantalla, sensores)', pad.l + 6, Math.min(Ht - pad.b - 6, Y(base) + 14));
  // punto actual
  const cy = energyModel(curL).totalWh;
  c.setLineDash([4, 4]); c.strokeStyle = eco; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(curL), Y(0)); c.lineTo(X(curL), Y(cy)); c.stroke(); c.setLineDash([]);
  c.fillStyle = eco; c.beginPath(); c.arc(X(curL), Y(cy), 5, 0, Math.PI * 2); c.fill(); c.strokeStyle = surf; c.lineWidth = 2; c.stroke();
  c.fillStyle = ink; c.font = '600 12px "IBM Plex Sans", sans-serif'; c.textAlign = X(curL) > Wd * 0.6 ? 'right' : 'left';
  c.fillText(`${f1(curL)} L → ${f0(cy)} Wh`, X(curL) + (c.textAlign === 'right' ? -9 : 9), Y(cy) - 9);
  $('#eChartNote').textContent = `Cada punto suma el consumo fijo del día más lo que gastan bombas, válvula y UV para servir esos litros. Tu estimación: ${f1(curL)} L/día ≈ ${f2(cy / 1000)} kWh/día.`;
}
function drawSpark() {
  const cv = $('#spark'); if (!cv.clientWidth) return; const { c, Wd, Ht } = fitCanvas(cv, 86);
  const acc = cssVar('--accent'), line = cssVar('--line'), ink2 = cssVar('--ink-2'), surf = cssVar('--surface');
  c.clearRect(0, 0, Wd, Ht); c.fillStyle = surf; c.fillRect(0, 0, Wd, Ht);
  const max = UI.cold ? 180 : 40; const pl = 42, pb = 6, pt = 8;
  c.strokeStyle = line; c.lineWidth = 1; c.font = '11px "IBM Plex Mono", monospace'; c.fillStyle = ink2; c.textAlign = 'right';
  for (const v of (UI.cold ? [0, 90, 180] : [0, 20, 40])) { const y = pt + (Ht - pt - pb) * (1 - v / max); c.beginPath(); c.moveTo(pl, y); c.lineTo(Wd, y); c.stroke(); c.fillText(v + ' W', pl - 5, y + 4); }
  if (spark.length < 2) return;
  const n = 160, stepX = (Wd - pl) / (n - 1), off = n - spark.length;
  c.beginPath();
  spark.forEach((v, i) => { const x = pl + (off + i) * stepX, y = pt + (Ht - pt - pb) * (1 - Math.min(max, v) / max); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.lineTo(pl + (n - 1) * stepX, Ht - pb); c.lineTo(pl + off * stepX, Ht - pb); c.closePath();
  c.globalAlpha = 0.16; c.fillStyle = acc; c.fill(); c.globalAlpha = 1;
  c.beginPath(); spark.forEach((v, i) => { const x = pl + (off + i) * stepX, y = pt + (Ht - pt - pb) * (1 - Math.min(max, v) / max); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.strokeStyle = acc; c.lineWidth = 2; c.stroke();
  const lv = spark[spark.length - 1]; c.fillStyle = acc; c.beginPath(); c.arc(pl + (n - 1) * stepX - 4, pt + (Ht - pt - pb) * (1 - Math.min(max, lv) / max), 4, 0, Math.PI * 2); c.fill();
}

// Datos
function renderLog(flash) {
  const rows = S.log.map((e, i) => (e.alert || e.live)
    ? `<tr class="${flash && i === 0 ? 'flash' : ''}"><td>${e.time}</td><td colspan="5" class="${e.live ? 'live-text' : 'warn-text'}">${esc(e.text)}</td><td>Enviado</td></tr>`
    : `<tr class="${flash && i === 0 ? 'flash' : ''}"><td>${e.time}</td><td class="n">${f0(e.ml)} mL</td><td class="n">${f0(e.pulses)}</td><td class="n">${f0(e.real)} mL</td><td class="n">${e.err >= 0 ? '+' : ''}${f1(e.err)} %</td><td class="n">${f1(e.bot)}</td><td>Enviado</td></tr>`).join('');
  $('#tLog').innerHTML = `<thead><tr><th>Hora</th><th class="n">Pedido</th><th class="n">Pulsos</th><th class="n">Real</th><th class="n">Error</th><th class="n">Botellas</th><th>Wi‑Fi</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="muted">Aún no hay operaciones. Dispensa un volumen para ver el primer registro.</td></tr>'}</tbody>`;
}
renderLog(false);
function activeLoadsText() {
  const n = { bomba1: 'Bomba principal', bomba2: 'Bomba secundaria', valvula: 'Electroválvula', uv: 'Lámpara UV', compresor: 'Compresor + condensador' };
  const l = Object.keys(n).filter(k => S.active[k]).map(k => n[k]);
  return l.length ? 'Cargas activas: ' + l.join(', ') + ' (vía relés/SSR)' : 'Cargas activas: ninguna (sólo ESP32, pantalla y sensores)';
}
function updateUI() {
  const P = powerNow();
  $('#pwrNow').textContent = `${f1(P)} W`; $('#eNow').textContent = `${f1(P)} W`;
  $('#eSess').textContent = `${f2(S.energyWh)} Wh`; $('#eLoads').textContent = activeLoadsText();
  const low = S.tank1 < H.umbralNivelBajo;
  const lv = $('#chLevel'); lv.innerHTML = `Depósito principal <b>${f0(S.tank1 * 100)} %</b>`; lv.classList.toggle('warn', low);
  $('#chTemp').innerHTML = `Agua <b>${f1(S.temp)} °C</b>${S.active.compresor ? ' · Enfriando' : ''}`;
  $('#chSold').innerHTML = `Vendido hoy <b>${f2(S.litros)} L</b>`;
  $('#pSaldo').textContent = money(S.saldo); $('#pBot').textContent = f1(S.userBottles);
  $('#dKpis').innerHTML = `
    <div class="kpi"><span>Número de usos</span><b>${f0(S.usos)}</b></div>
    <div class="kpi"><span>Litros dispensados</span><b>${f2(S.litros)} L</b></div>
    <div class="kpi ${low ? 'warn' : ''}"><span>Nivel depósito principal</span><b>${f0(S.tank1 * 100)} %</b></div>
    <div class="kpi"><span>Nivel depósito secundario</span><b>${f0(S.tank2 * 100)} %</b></div>
    <div class="kpi"><span>Temperatura del agua</span><b>${f1(S.temp)} °C</b></div>
    <div class="kpi eco"><span>Botellas evitadas</span><b>${f1(S.botellas)}</b></div>
    <div class="kpi eco"><span>Plástico evitado</span><b>${f0(S.botellas * CONFIG.gramosPET)} g</b></div>
    <div class="kpi"><span>Energía de la sesión</span><b>${f2(S.energyWh)} Wh</b></div>`;
  $('#dCom').innerHTML = `
    <div class="kpi"><span>Litros servidos</span><b>${f0(S.com.litros)} L</b></div>
    <div class="kpi eco"><span>Botellas evitadas</span><b>${f0(S.com.botellas)}</b></div>
    <div class="kpi eco"><span>Plástico ahorrado</span><b>${f1(S.com.botellas * CONFIG.gramosPET / 1000)} kg</b></div>
    <div class="kpi eco"><span>CO₂e evitado</span><b>${f0(S.com.botellas * CONFIG.co2PorBotella / 1000)} kg</b></div>`;
  if (!$('#tab-energia').hidden) drawSpark();
}

/* ==========================================================================
   MODO EN VIVO: el modelo refleja (y puede ejecutar) operaciones reales de la plataforma
   ========================================================================== */
// Modo puente: el modelo vive dentro de la demo y le pide los datos a la página que lo contiene
// (mismas rutas que la plataforma, respondidas por la demo con postMessage).
const BRIDGE = !!document.querySelector('meta[name="av-bridge"]');
const rpcWaiting = new Map(); let rpcSeq = 0;
if (BRIDGE) {
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    const m = e.data;
    if (!m || m.type !== 'av-rpc-res' || !rpcWaiting.has(m.id)) return;
    const done = rpcWaiting.get(m.id); rpcWaiting.delete(m.id); done(m);
  });
}
function bridgeCall(method, url, body) {
  return new Promise((resolve, reject) => {
    const id = ++rpcSeq;
    const timer = setTimeout(() => { rpcWaiting.delete(id); reject(Object.assign(new Error('La demo no respondió.'), { status: 0 })); }, 4000);
    rpcWaiting.set(id, (m) => {
      clearTimeout(timer);
      if (m.ok) resolve(m.data);
      else reject(Object.assign(new Error((m.data && m.data.error) || 'Error de la demo'), { status: m.status }));
    });
    window.parent.postMessage({ type: 'av-rpc', id, method, url, body }, '*');
  });
}
async function liveFetch(url, opts = {}) {
  if (BRIDGE) return bridgeCall(opts.method || 'GET', url, opts.body ? JSON.parse(opts.body) : undefined);
  const r = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...opts,
    headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': LIVE.csrf || '' } : {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || 'La plataforma no respondió como se esperaba.'); e.status = r.status; throw e; }
  return d;
}
const livePost = (url, body) => liveFetch(url, { method: 'POST', body: JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function liveSession() {
  try {
    const me = await liveFetch('/api/me');
    LIVE.me = me; LIVE.csrf = me.csrf; S.saldo = me.balance_cents / 100; CONFIG.usuario.nombre = me.name;
  } catch { LIVE.me = null; LIVE.csrf = null; }
  renderLiveStatus();
}
function liveMsg(text, ms = 7000) { LIVE.msg = text; LIVE.msgUntil = Date.now() + ms; renderLiveStatus(); }
function renderLiveStatus() {
  const box = $('#liveStatus');
  box.hidden = !S.live;
  if (!S.live) return;
  const showMsg = LIVE.msg && Date.now() < LIVE.msgUntil;
  const key = showMsg ? 'm' + LIVE.msg : !LIVE.ok ? 'off' : LIVE.me ? `me${LIVE.me.name}${S.saldo}` : 'anon';
  if (key === LIVE.statusKey) return;
  LIVE.statusKey = key; box.textContent = '';
  if (showMsg) box.append(LIVE.msg);
  else if (!LIVE.ok) box.append('Sin conexión con la plataforma. Reintentando…');
  else if (LIVE.me) box.append(`Sesión: ${LIVE.me.name} · saldo ${money(S.saldo)}. Los botones de volumen compran con el saldo de prueba.`);
  else if (BRIDGE) box.append('Para comprar desde el modelo, inicia sesión en el celular de la demo.');
  else {
    const a = document.createElement('a'); a.href = '/login'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'inicia sesión en la app';
    box.append('Para comprar desde el modelo, ', a, ' y vuelve a esta pestaña.');
  }
}
function liveCaption() {
  $('#capStep').textContent = `En vivo · ${LIVE.id}`;
  $('#capTitle').textContent = 'Esperando a un usuario';
  $('#capText').textContent = BRIDGE
    ? 'Compra desde el celular de la demo (Dispensar → Escanear el QR) o aquí con 250, 500 o 750 mL: el modelo anima esa misma compra.'
    : 'La pantalla muestra el código real de este dispensador. Escanéalo desde la app (o usa «Abrir en la app» en el simulador), o compra aquí con 250, 500 o 750 mL. Todo lo que pase en la plataforma se refleja en el modelo.';
}
function liveStep(i) { if (S.step !== i) setStep(i); }

async function loadDispensers() {
  if (LIVE.dispensers.length) return;
  try {
    const { dispensadores } = await liveFetch('/api/simulador/dispensadores');
    LIVE.dispensers = dispensadores;
    if (!dispensadores.some((d) => d.id === LIVE.id)) LIVE.id = dispensadores[0]?.id || LIVE.id;
    const seg = $('#liveDisp'); seg.textContent = '';
    for (const d of dispensadores) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = d.id; b.title = `${d.name} · ${d.location}`;
      b.setAttribute('aria-pressed', String(d.id === LIVE.id));
      b.addEventListener('click', () => {
        if (LIVE.id === d.id || LIVE.buying) return;
        LIVE.id = d.id; LIVE.phase = null; LIVE.prevSec = null; LIVE.qrCode = null;
        Object.keys(S.active).forEach((k) => (S.active[k] = false)); S.bottleIn = false; S.phoneOn = false;
        seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        try { history.replaceState(null, '', `?modo=vivo&d=${encodeURIComponent(d.id)}`); } catch { /* sin historial */ }
        liveCaption(); liveTick();
      });
      seg.append(b);
    }
  } catch { LIVE.ok = false; }
}

async function liveTick() {
  if (!S.live) return;
  let d;
  try { d = await liveFetch(`/api/simulador/dispensadores/${encodeURIComponent(LIVE.id)}`); LIVE.ok = true; }
  catch { LIVE.ok = false; renderLiveStatus(); return; }
  if (!S.live || d.id !== LIVE.id) return;
  const now = performance.now();
  CONFIG.proyecto.dispensador = `${d.id} · ${d.location}`;
  S.tank1 = d.level_main; S.temp = d.temp;
  S.maint = d.mantenimiento || null; S.llenando = !!d.llenando;
  verAviso(d.aviso || null, d);
  // El termostato lo ejecuta el dispensador (plataforma o demo); aquí sólo se refleja su estado.
  const compOn = !!d.compresor && UI.cold;
  if (compOn !== S.active.compresor) { S.active.compresor = compOn; pulseCtrl(); }
  if (LIVE.prevSec != null && d.level_sec > LIVE.prevSec + 0.0005) { S.active.bomba1 = true; LIVE.pumpUntil = now + 800; }
  LIVE.prevSec = d.level_sec; S.tank2 = d.level_sec;
  if (LIVE.pumpUntil && now > LIVE.pumpUntil) { S.active.bomba1 = false; LIVE.pumpUntil = 0; }
  S.com.botellas = d.comunidad_botellas; S.com.litros = d.comunidad_botellas * CONFIG.botellaRefML / 1000;
  if (d.code && d.code !== LIVE.qrCode) { LIVE.qrCode = d.code; const img = new Image(); img.src = d.qr; LIVE.qrImg = img; }
  if (d.code) LIVE.codeExp = Date.now() + d.code_expires_in * 1000;

  if (d.state === 'dispensando' && d.progress) {
    if (LIVE.phase !== 'dispensing') {
      LIVE.phase = 'dispensing';
      S.targetML = d.progress.target; S.selML = d.progress.target; S.realML = 0; S.sensorML = 0;
      S.bottleIn = true; bottle.visible = true; bottleWater.scale.y = 0.0001;
      // El celular sólo se muestra si la compra se hizo desde este modelo (no se muestran datos de otros usuarios).
      S.screen = 'dispense'; S.phoneOn = LIVE.mine; S.phone = 'dispense';
      pulseCtrl(); S.active.uv = true; S.active.bomba2 = true; S.active.valvula = true;
      sendPacket(CLOUD, ESP, 0x4cc68c, 0.9);
      liveStep(5); camTo('dispense');
    }
    S.sensorML = d.progress.ml; S.realML = d.progress.ml; S.pulses = Math.floor(d.progress.ml / 1000 * H.pulsosPorLitro);
    const f = d.progress.ml / d.progress.target;
    liveStep(f >= 0.85 ? 7 : f > 0.08 ? 6 : 5);
  } else {
    if (LIVE.phase === 'dispensing') {
      // El dispensador cortó: volumen alcanzado
      S.active.bomba2 = false; S.active.valvula = false; pulseCtrl();
      S.sensorML = S.targetML; S.realML = S.targetML; S.pulses = Math.floor(S.targetML / 1000 * H.pulsosPorLitro);
      liveStep(8); S.screen = 'done'; S.phone = 'done';
      setTimeout(() => { S.active.uv = false; }, 600);
      const ml = S.targetML, bot = ml / CONFIG.botellaRefML;
      S.usos++; S.litros += ml / 1000; S.botellas += bot; S.userBottles += bot;
      addLog({ live: true, text: `Venta registrada en la plataforma: ${f0(ml)} mL en ${d.id} · ${botellasTxt(ml)} evitada${bot > 1 ? 's' : ''}` });
      sendPacket(ESP, CLOUD, 0x4cc68c, 1.0);
      setTimeout(() => { if (S.live && LIVE.phase === 'done') { liveStep(9); camTo('net'); } }, 900);
      LIVE.phase = 'done'; LIVE.doneUntil = now + 6500;
      if (LIVE.me) liveSession();
    }
    if (LIVE.phase === 'done' && now < LIVE.doneUntil) { /* se mantiene la pantalla de «¡Listo!» */ }
    else {
      if (LIVE.phase === 'done') { S.bottleIn = false; S.phoneOn = false; LIVE.mine = false; camTo('general'); }
      if (d.state === 'fuera_de_servicio') {
        if (LIVE.phase !== 'oos') { LIVE.phase = 'oos'; S.screen = 'oos'; liveStep(-1); }
      } else if (d.reserved) {
        if (LIVE.phase !== 'reserved') {
          LIVE.phase = 'reserved'; S.screen = 'live-reserved'; S.qrScanned = true;
          if (!LIVE.buying) { sendPacket(PHONE_POS, CLOUD, 0x38c1d7); liveStep(2); camTo('screen'); }
        }
      } else if (LIVE.phase !== 'idle') {
        LIVE.phase = 'idle'; S.screen = 'qr'; S.qrScanned = false;
        if (!LIVE.buying) S.phoneOn = false;
        liveStep(-1);
      }
    }
  }
  renderLiveStatus(); refreshButtons();
}

async function liveBuy(ml) {
  if (LIVE.buying || LIVE.phase === 'dispensing') return;
  if (!LIVE.me) await liveSession();
  if (!LIVE.me) { liveMsg(BRIDGE ? 'Inicia sesión en el celular de la demo para comprar desde el modelo.' : 'Inicia sesión en la app (en otra pestaña) para comprar desde el modelo.'); return; }
  LIVE.buying = true; refreshButtons();
  try {
    const d = await liveFetch(`/api/simulador/dispensadores/${encodeURIComponent(LIVE.id)}`);
    if (!d.code) throw new Error('El dispensador no está disponible en este momento.');
    S.selML = ml; S.phoneOn = true; S.phone = 'scan'; liveStep(1); camTo('qr');
    await sleep(1200);
    await livePost('/api/dispensar/vincular', { code: d.code });
    sendPacket(PHONE_POS, CLOUD, 0x38c1d7);
    S.phone = 'confirm'; liveStep(2);
    await sleep(1100);
    S.phone = 'paying'; liveStep(3); sendPacket(PHONE_POS, CLOUD, 0x38c1d7);
    const r = await livePost('/api/pedidos', { code: d.code, ml, idem: crypto.randomUUID() });
    LIVE.mine = true;
    LIVE.me.balance_cents -= r.order.price_cents; S.saldo = LIVE.me.balance_cents / 100;
    S.phone = 'paid'; liveStep(4);
    liveMsg(`Compra aprobada: ${f0(ml)} mL por ${money(r.order.price_cents / 100)}. Saldo: ${money(S.saldo)}.`);
  } catch (e) {
    if (e.status === 401) { LIVE.me = null; LIVE.csrf = null; }
    S.phoneOn = false;
    liveMsg(e.message || 'No se pudo completar la compra.');
  } finally { LIVE.buying = false; refreshButtons(); }
}

async function setMode(mode) {
  const live = mode === 'vivo';
  if (live === S.live) return;
  stopAll();
  await sleep(80);
  Object.keys(S.active).forEach((k) => (S.active[k] = false));
  S.bottleIn = false; S.phoneOn = false; S.realML = 0; S.sensorML = 0; S.tap = null; S.choice = null;
  S.live = live;
  document.body.classList.toggle('is-live', live);
  $('#modeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('#liveDisp').hidden = !live;
  try { history.replaceState(null, '', live ? `?modo=vivo&d=${encodeURIComponent(LIVE.id)}` : location.pathname); } catch { /* sin historial */ }
  if (live) {
    LIVE.phase = null; LIVE.prevSec = null; LIVE.qrCode = null; LIVE.statusKey = '';
    S.screen = 'qr'; S.qrScanned = false; liveCaption();
    await loadDispensers(); await liveSession(); await liveTick();
    clearInterval(LIVE.timer); LIVE.timer = setInterval(liveTick, 500);
  } else {
    clearInterval(LIVE.timer); LIVE.timer = null;
    S.tank1 = H.nivelInicialPrincipal; S.tank2 = H.nivelInicialSecundario; S.saldo = CONFIG.usuario.saldoInicial;
    CONFIG.usuario.nombre = DEMO_NAME; CONFIG.proyecto.dispensador = DEMO_DISP;
    S.screen = 'idle'; setStep(-1);
  }
  renderLiveStatus(); refreshButtons();
}
$('#modeSeg').addEventListener('click', (e) => { const b = e.target.closest('button[data-mode]'); if (b) setMode(b.dataset.mode); });
// También en «Demostración» el nivel del depósito principal y el aviso al proveedor vienen de la plataforma
// (o de la demo), para que el modelo y el panel de administración siempre muestren lo mismo.
S.platform = false;
let syncFails = 0, syncSkipUntil = 0;
async function syncDemo() {
  if (S.live || USO.activo || Date.now() < syncSkipUntil) return; // durante la simulación de uso el modelo usa su propio depósito
  try {
    const d = await liveFetch(`/api/simulador/dispensadores/${encodeURIComponent(LIVE.id)}`);
    syncFails = 0;
    if (S.live) return;
    S.platform = true; S.tank1 = d.level_main;
    S.maint = d.mantenimiento || null; S.llenando = !!d.llenando;
    verAviso(d.aviso || null, d);
  } catch {
    S.platform = false;
    if (++syncFails >= 3) syncSkipUntil = Date.now() + 15000; // sin plataforma (modelo suelto): se reintenta despacio
  }
}
setInterval(syncDemo, 1000); syncDemo();
if (new URLSearchParams(location.search).has('depurar')) window.__av = { S, VIS, SUP, truck, person, camera, camTo: (n) => camTo(n) }; // sólo para pruebas
window.addEventListener('focus', () => { if (S.live) liveSession(); });
setInterval(() => { if (S.live) { renderLiveStatus(); if (!LIVE.me) liveSession(); } }, 8000);
{
  const qp = new URLSearchParams(location.search);
  if (/^[A-Z0-9-]{2,12}$/.test(qp.get('d') || '')) LIVE.id = qp.get('d');
  if (BRIDGE) {
    document.body.classList.add('is-bridge');
    const vb = document.querySelector('#modeSeg button[data-mode="vivo"]'); if (vb) vb.textContent = 'Conectado a la demo';
  }
  if (qp.get('modo') === 'vivo' || BRIDGE) setMode('vivo');
}

/* ==========================================================================
   SIMULACIÓN DE USO EN 3D (pestaña «Simulación de uso»)
   El motor (simulacion-uso.js) decide quién llega, quién espera, quién compra y cuándo viene el
   proveedor. Aquí sólo se dibuja: estudiantes que caminan por la plaza, hacen fila, llenan su
   botella en la boquilla y se van; el dispensador bombea de verdad; y si el agua se acaba llega el
   camión del proveedor (la misma animación de la visita). Los números se ven en la pantalla del
   dispensador, en los contadores sobre el 3D y en la pestaña.
   ========================================================================== */
const SERV = new THREE.Vector3(BOT.x + 0.1, 0, 3.8);                     // donde se para quien compra
const QPOS = (k) => (k < 6 ? new THREE.Vector3(0.1 + (k % 2 ? 0.45 : -0.45), 0, 6.6 + 2.4 * k)
  : new THREE.Vector3(2.8 + 2.5 * (k - 6), 0, 19.2 + (k % 2) * 0.4));      // fila: hacia +z y luego dobla a la derecha
const SPAWNS = [[4, 50], [48, 2], [32, 34], [-16, 34], [22, 46]].map(([x, z]) => new THREE.Vector3(x, 0, z));
const SKINS = [0xc98b5e, 0x8d5a3b, 0xe0b48c, 0x6b4430, 0xb87d55, 0xa86b45];
const SHIRTS = [0x1f7a3f, 0xf5d046, 0xf4f4f4, 0x2a5db0, 0xd9534f, 0x7d4fb0, 0x20a39e, 0xf28c28, 0x1f7a3f];
const PANTS = [0x2b3640, 0x3b4f7a, 0x5b4a3a, 0x222222, 0x46505a];
const BAGS = [0x1c1f22, 0x7a2e2e, 0x23466e, 0x3e5e2e, 0x5a4a8a];
function makeStudent(i) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const m = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = m(SKINS[i % SKINS.length], 0.7), shirt = m(SHIRTS[(i * 3) % SHIRTS.length]), pants = m(PANTS[i % PANTS.length], 0.85);
  const add = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const B = {};
  for (const z of [-0.4, 0.4]) {
    const hip = new THREE.Group(); hip.position.set(0, 4.0, z); g.add(hip);
    add(new THREE.BoxGeometry(0.58, 3.75, 0.58), pants, 0, -1.88, 0, hip); add(new THREE.BoxGeometry(1.0, 0.38, 0.68), m(i % 2 ? 0xf2f2f2 : 0x22262a), 0.17, -3.8, 0, hip);
    B[z < 0 ? 'legL' : 'legR'] = hip;
  }
  add(new THREE.BoxGeometry(1.15, 3.0, 1.8), shirt, 0, 5.5, 0);
  add(new THREE.BoxGeometry(0.9, 2.2, 1.4), m(BAGS[i % BAGS.length], 0.9), -0.98, 5.6, 0);            // mochila
  add(new THREE.BoxGeometry(0.45, 0.4, 0.45), skin, 0, 7.15, 0);
  add(new THREE.SphereGeometry(0.6, 18, 14), skin, 0, 7.85, 0);
  const hair = add(new THREE.SphereGeometry(0.64, 18, 10, 0, Math.PI * 2, 0, Math.PI * (i % 3 === 0 ? 0.62 : 0.5)), m([0x1b1410, 0x3a2416, 0x0e0b09][i % 3], 0.9), -0.05, 7.95, 0);
  hair.rotation.z = 0.25;
  for (const z of [-1.05, 1.05]) {
    const sh = new THREE.Group(); sh.position.set(0, 6.75, z); g.add(sh);
    add(new THREE.BoxGeometry(0.42, 2.8, 0.42), shirt, 0, -1.4, 0, sh); add(new THREE.SphereGeometry(0.27, 10, 8), skin, 0, -2.9, 0, sh);
    B[z < 0 ? 'armL' : 'armR'] = sh;
  }
  // su botella reutilizable (en la mano izquierda mientras camina)
  const bot = add(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 14), m([0x2c9e66, 0x2a7fc9, 0xe85d75, 0xf2a516][i % 4], 0.4), 0, -3.2, 0, B.armL);
  const s = 0.92 + (i % 5) * 0.035; g.scale.setScalar(s);
  return { g, B, bot, p: null, peeked: false, via: null, exit: null, walkT: Math.random() * 10 };
}
function usoAvatar(p) {
  if (!USO.pool.length) for (let i = 0; i < 18; i++) USO.pool.push(makeStudent(i));
  const av = USO.pool.find((a) => !a.p); if (!av) return null;
  av.p = p; av.peeked = false; av.holding = false;
  const sp = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
  av.g.position.set(sp.x + (Math.random() - 0.5) * 3, 0, sp.z + (Math.random() - 0.5) * 3);
  av.exit = SPAWNS[Math.floor(Math.random() * SPAWNS.length)].clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
  av.via = new THREE.Vector3(3 + Math.random() * 3, 0, 9 + Math.random() * 6);   // los que ven la fila larga se acercan y se dan la vuelta
  av.g.visible = true; av.bot.visible = true;
  return av;
}
function usoLiberar(av) { av.p = null; av.g.visible = false; av.B.armR.quaternion.identity(); }
const tmpU = new THREE.Vector3();
function usoAvatares(dR) {
  const sim = USO.sim; if (!sim) return;
  const paso = 7.4 * Math.min(USO.velEf || 1, 14) * dR;     // a velocidades altas caminan más rápido (si no, nunca llegan)
  for (const av of USO.pool) {
    const p = av.p; if (!p) continue;
    let target, mirar = null;
    if (sim.atendiendo === p) { target = SERV; mirar = new THREE.Vector3(0, 0, -1); }
    else {
      const k = sim.cola.indexOf(p);
      if (k >= 0) { target = QPOS(k); mirar = new THREE.Vector3(SERV.x - target.x, 0, SERV.z - target.z); }
      else if (p.fase === 'salir') { target = (p.motivo === 'cola' || p.motivo === 'mantenimiento') && !av.peeked ? av.via : av.exit; }
      else target = QPOS(Math.min(sim.cola.length, 9));
    }
    tmpU.copy(target).sub(av.g.position); tmpU.y = 0;
    const dist = tmpU.length(), moving = dist > 0.15;
    if (moving) {
      const d = Math.min(dist, paso); av.g.position.addScaledVector(tmpU.normalize(), d);
      av.g.rotation.y = Math.atan2(-tmpU.z, tmpU.x); av.walkT += dR * 7.5 * Math.min(USO.velEf || 1, 3);
    } else if (mirar) av.g.rotation.y = Math.atan2(-mirar.z, mirar.x);
    const sw = moving ? Math.sin(av.walkT) * 0.55 : 0;
    av.B.legL.rotation.z = sw; av.B.legR.rotation.z = -sw; av.B.armL.rotation.z = -sw * 0.6;
    // en la boquilla: deja su botella bajo el dispensador y apunta con el brazo
    const enBoquilla = sim.atendiendo === p && !moving && p.fase !== 'acercarse';
    av.bot.visible = !enBoquilla;
    if (enBoquilla) { av.g.updateMatrixWorld(true); const loc = av.g.worldToLocal(new THREE.Vector3(BOT.x, 2.9, BOT.z + 0.4)).sub(av.B.armR.position).normalize(); av.B.armR.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), loc), 0.3); }
    else { av.B.armR.quaternion.slerp(new THREE.Quaternion(), 0.25); av.B.armR.rotation.z = sw * 0.6; }
    if (p.fase === 'salir' && !moving) {
      if ((p.motivo === 'cola' || p.motivo === 'mantenimiento') && !av.peeked) av.peeked = true;
      else usoLiberar(av);
    }
  }
}
// Proveedor del motor → misma animación de aviso y visita del camión
function usoProveedor() {
  const sim = USO.sim, P = sim.prov;
  if (P !== USO.lastP) { if (P) USO.visitaId++; USO.lastP = P; }
  let a = null;
  if (P) {
    const E = { enviado: 'enviado', en_camino: 'confirmado', conectando: 'en_sitio', llenando: 'en_sitio', desconectando: 'reabastecido' };
    a = { id: 'uso' + USO.visitaId, tipo: 'aviso', estado: E[P.estado], nivel: P.nivel ?? sim.main, conectando: P.estado === 'conectando',
      llego: USO.llego, llega_en_s: P.estado === 'en_camino' ? Math.max(0, Math.round(P.hasta - sim.t)) : null, reabastecido: Date.now() };
  }
  verAviso(a, { llenando: P && P.estado === 'llenando' });
}
// Cada cuadro: avanza el motor y pasa su estado al dispensador 3D
function usoFrame() {
  const sim = USO.sim; if (!USO.activo || !sim) return;
  const now = performance.now(), dR = Math.min(0.5, (now - (USO.last || now)) / 1000); USO.last = now;
  const visitando = (sim.prov && ['conectando', 'llenando', 'desconectando'].includes(sim.prov.estado)) || !!VIS.fase;
  USO.velEf = visitando ? Math.min(USO.vel, USO.rapido ? 60 : 20) : USO.vel;   // la visita se ve completa aunque vaya rápido
  VIS.rate = USO.rapido ? 3 : 1;
  // dispensador
  const a = sim.atendiendo;
  S.tank1 = sim.main; S.tank2 = sim.sec;
  S.maint = sim.disponible ? null : 'Reabastecimiento: el proveedor está llenando el depósito';
  S.llenando = !!(sim.prov && sim.prov.estado === 'llenando');
  S.active.bomba1 = sim.sec < 0.9 && sim.main > 0.002;
  const llen = !!(a && a.fase === 'llenando');
  S.active.bomba2 = llen; S.active.valvula = llen; S.active.uv = llen;
  if (a) {
    S.selML = a.ml; S.targetML = a.ml; S.sensorML = a.servido || 0; S.realML = a.servido || 0; S.pulses = Math.floor(S.sensorML / 1000 * H.pulsosPorLitro);
    S.bottleIn = a.fase === 'llenando' || a.fase === 'retirar' || a.fase === 'pagar'; if (S.bottleIn) bottle.visible = true;
    S.screen = { acercarse: 'select', pagar: 'validate', llenando: 'dispense', retirar: 'done' }[a.fase] || 'uso';
    S.cutoff = a.fase === 'retirar';
  } else { S.bottleIn = false; S.screen = 'uso'; }
  usoProveedor();
  usoAvatares(dR);
}
// El reloj de la simulación avanza con un temporizador (no depende de cuántos cuadros dibuje el equipo)
setInterval(() => {
  const now = performance.now(), dR = Math.min(2, (now - (USO.lastSim || now)) / 1000); USO.lastSim = now;
  if (USO.activo && USO.corriendo && USO.sim && !USO.sim.terminado) USO.sim.avanzar(dR * (USO.velEf || USO.vel));
}, 100);
// Pantalla del dispensador mientras nadie compra: impacto del día
function scrUso(c, t) {
  const r = USO.sim ? USO.sim.resumen() : null; if (!r) return scrIdle(c, t);
  rr(c, 28, 62, 584, 250, 22, '#ffffff');
  txt(c, 'HOY EN ESTE BEBEDERO', 52, 100, FNT(700, 17), D.eco);
  txt(c, f0(r.botellas), 52, 186, FNT(800, 86), D.acc);
  txt(c, 'botellas plásticas evitadas', 52, 222, FNT(700, 22), D.ink);
  txt(c, `${f0(r.atendidos)} personas · ${f1(r.litros)} L servidos · ${f1(r.plasticoG / 1000)} kg de plástico`, 52, 262, FNT(600, 18), D.ink2);
  txt(c, `${r.cola ? `En fila: ${r.cola}` : 'Sin fila'} · ${r.hora}`, 52, 292, FNT(600, 18), D.ink2);
  drawDrop(c, 520, 250, 120, t);
  const m = CONFIG.mensajesEco[Math.floor(t / 6) % CONFIG.mensajesEco.length];
  rr(c, 28, 326, 584, 132, 20, '#ffffff');
  txt(c, m.tag.toUpperCase(), 52, 360, FNT(700, 15), D.eco); txt(c, m.dato, 52, 410, FNT(800, 40), D.acc);
  c.font = FNT(600, 17); c.fillStyle = D.ink; wrapText(c, m.texto, 230, 380, 360, 22);
}

/* ---- Pestaña: controles, indicadores, gráfico y registro ---- */
const UI_USO = { kpis: $('#usoKpis'), ev: $('#usoEv'), chart: $('#usoChart'), evN: -1, serieN: -1 };
function usoCfg() {
  return { inicioH: Number($('#usoInicio').value), duracionH: Number($('#usoDur').value), escenario: $('#usoEsc').value, rapido: $('#usoRapido').checked };
}
function usoIniciar() {
  if (USO.activo && USO.sim && !USO.sim.terminado) { USO.corriendo = !USO.corriendo; usoBotones(); return; }   // pausar / seguir
  usoLimpiar();
  if (S.live) setMode('demo');
  stopAll(); S.manual = false;
  USO.sim = new SimulacionUso(usoCfg());
  USO.rapido = $('#usoRapido').checked;
  USO.sim.on('llega', (p) => usoAvatar(p));
  USO.sim.on('proveedorLlega', () => { USO.llego = Date.now(); });
  USO.sim.on('fin', () => { USO.corriendo = false; usoBotones(); usoResumen(); });
  USO.activo = true; USO.corriendo = true; USO.last = 0; USO.visitaId = 0; USO.lastP = null;
  $('#usoHud').hidden = false; $('#usoResumen').hidden = true; UI_USO.evN = -1; UI_USO.serieN = -1;
  camGoal = { p: new THREE.Vector3(...CAMS.fila.p), t: new THREE.Vector3(...CAMS.fila.t) };
  $('#capStep').textContent = 'Simulación de uso'; $('#capTitle').textContent = 'Estudiantes usando el bebedero';
  $('#capText').textContent = 'Llegan sobre todo en los cambios de clase y al almuerzo. Mira la fila, la boquilla y los contadores; si el agua se acaba, llega el proveedor.';
  usoBotones(); usoPanel(true);
}
function usoLimpiar() {
  USO.activo = false; USO.corriendo = false; USO.sim = null;
  for (const av of USO.pool) usoLiberar(av);
  Object.keys(S.active).forEach((k) => (S.active[k] = false));
  S.maint = null; S.llenando = false; S.bottleIn = false; S.tank1 = H.nivelInicialPrincipal; S.tank2 = H.nivelInicialSecundario; S.screen = 'idle';
  VIS.rate = 1; verAviso(null);
  $('#usoHud').hidden = true;
}
// Detener: termina la simulación ahora (con resumen) y deja el modelo como antes; los estudiantes se van.
function usoDetener() {
  const sim = USO.sim; if (!sim || !USO.activo) return;
  if (!sim.terminado) { sim.evento('Simulación detenida', 'info'); sim.terminar(); }
  for (const av of USO.pool) usoLiberar(av);
  Object.keys(S.active).forEach((k) => (S.active[k] = false));
  S.maint = null; S.llenando = false; S.bottleIn = false; S.tank1 = H.nivelInicialPrincipal; S.tank2 = H.nivelInicialSecundario; S.screen = 'idle';
  USO.activo = false; USO.corriendo = false; VIS.rate = 1; verAviso(null);
  $('#usoHud').hidden = true; idleCaption(); usoBotones(); usoPanel(true);
}
function usoBotones() {
  const b = $('#usoPlay');
  b.textContent = !USO.activo || USO.sim?.terminado ? 'Iniciar simulación' : USO.corriendo ? 'Pausar' : 'Seguir';
  $('#usoAdel').disabled = !USO.activo || !USO.sim || USO.sim.terminado;
  const activa = USO.activo && USO.sim && !USO.sim.terminado;
  $('#usoStop').disabled = !USO.activo;
  const g = $('#btnUsoAbrir');                       // botón verde bajo el 3D: iniciar o detener
  g.textContent = activa ? 'Detener simulación' : 'Simulación con personas (6 h)';
  g.classList.toggle('btn-uso', !activa); g.classList.toggle('btn-stop', !!activa);
  for (const el of [$('#usoInicio'), $('#usoDur'), $('#usoEsc')]) el.disabled = USO.activo && !USO.sim?.terminado;
}
$('#usoPlay').addEventListener('click', usoIniciar);
$('#usoStop').addEventListener('click', usoDetener);
$('#hStop').addEventListener('click', usoDetener);
// Botón verde bajo el 3D: abre la pestaña de la simulación y la inicia (o la pausa / sigue)
$('#btnUsoAbrir').addEventListener('click', () => {
  if (USO.activo && USO.sim && !USO.sim.terminado) { usoDetener(); return; }
  openTab('uso');
  const tab = $('#tab-uso'); if (tab.scrollIntoView) tab.scrollIntoView({ block: 'nearest' });
  if (!USO.activo || USO.sim?.terminado) usoIniciar();
});
$('#usoReset').addEventListener('click', () => { usoLimpiar(); usoBotones(); usoPanel(true); $('#usoResumen').hidden = true; idleCaption(); });
$('#usoAdel').addEventListener('click', () => { if (USO.sim) USO.sim.adelantarProveedor(); });
$('#usoDur').addEventListener('input', (e) => { $('#usoDurTxt').textContent = `${e.target.value} h`; });
$('#usoRapido').addEventListener('change', (e) => { USO.rapido = e.target.checked; if (USO.sim) USO.sim.cfg.rapido = e.target.checked; });
$('#usoVel').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]'); if (!b) return;
  USO.vel = Number(b.dataset.v); $('#usoVel').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
});
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function usoPanel(forzar) {
  const sim = USO.sim, r = sim ? sim.resumen() : null;
  // contadores sobre el 3D
  if (r) {
    $('#hReloj').textContent = r.hora; $('#hVel').textContent = USO.corriendo ? `×${USO.velEf || USO.vel}` : 'En pausa';
    $('#hBar').style.width = `${r.progreso * 100}%`; $('#hBot').textContent = f0(r.botellas);
    $('#hAt').textContent = f0(r.atendidos); $('#hCola').textContent = r.cola; $('#hDep').textContent = `${f0(r.nivel * 100)} %`;
    $('#hEstado').textContent = r.proveedor === 'enviado' ? 'Nivel bajo: se avisó al proveedor'
      : r.proveedor === 'en_camino' ? `Proveedor en camino: llega en ${mmss(r.proveedorEn)}` : r.mantenimiento ? 'Mantenimiento: el proveedor está rellenando' : r.nivel < 0.02 && r.nivelFrio < 0.05 ? 'Sin agua' : '';
  }
  $('#usoBar').style.width = `${(r ? r.progreso : 0) * 100}%`;
  $('#usoProgTxt').textContent = !r ? 'Lista para iniciar' : sim.terminado ? `Terminó a las ${r.hora}` : `${r.hora} · ${f0(r.progreso * 100)} % de ${sim.cfg.duracionH} h`;
  // indicadores
  const k = (lbl, val, cls = '') => `<div class="kpi ${cls}"><span>${lbl}</span><b>${val}</b></div>`;
  const z = r || { botellas: 0, atendidos: 0, litros: 0, seFueron: 0, llegaron: 0, esperaProm: 0, colaMax: 0, visitas: 0, sinServicioMin: 0, ingresos: 0, plasticoG: 0, co2Kg: 0, energiaKWh: 0, atendidosHora: 0 };
  const pctFue = z.llegaron ? z.seFueron / z.llegaron : 0;
  UI_USO.kpis.innerHTML = [
    k('Botellas plásticas evitadas', f0(z.botellas), 'eco'), k('Personas atendidas', `${f0(z.atendidos)} <small>(${f0(z.atendidosHora)}/h)</small>`),
    k('Agua servida', `${f1(z.litros)} L`), k('Se fueron sin comprar', `${f0(z.seFueron)} <small>(${f0(pctFue * 100)} %)</small>`, pctFue > 0.15 ? 'warn' : ''),
    k('Espera promedio en fila', mmss(z.esperaProm)), k('Fila más larga', `${z.colaMax} personas`, z.colaMax >= 8 ? 'warn' : ''),
    k('Visitas del proveedor', f0(z.visitas)), k('Tiempo sin servicio', `${f0(z.sinServicioMin)} min`, z.sinServicioMin > 30 ? 'warn' : ''),
    k('Ingresos (saldo)', money0(z.ingresos)), k('Plástico evitado', `${f1(z.plasticoG / 1000)} kg`, 'eco'),
    k('CO₂e evitado', `${f1(z.co2Kg)} kg`, 'eco'), k('Energía usada', `${f2(z.energiaKWh)} kWh`),
  ].join('');
  // registro
  if (sim && (forzar || sim.eventos.length !== UI_USO.evN)) {
    UI_USO.evN = sim.eventos.length; UI_USO.ev.textContent = '';
    for (const e of sim.eventos.slice(0, 40)) { const li = document.createElement('li'); li.className = e.tipo; const tm = document.createElement('time'); tm.textContent = e.hora; const sp = document.createElement('span'); sp.textContent = e.texto; li.append(tm, sp); UI_USO.ev.append(li); }
  } else if (!sim) UI_USO.ev.textContent = '';
  if (forzar || (sim && sim.serie.length !== UI_USO.serieN)) { UI_USO.serieN = sim ? sim.serie.length : 0; usoGrafico(); }
}
function usoGrafico() {
  const cv = UI_USO.chart, c = cv.getContext('2d'), W = cv.width, Hh = cv.height, sim = USO.sim;
  const css = getComputedStyle(document.documentElement), col = (n, d) => css.getPropertyValue(n).trim() || d;
  c.clearRect(0, 0, W, Hh);
  const pad = { l: 34, r: 34, t: 12, b: 26 }, w = W - pad.l - pad.r, h = Hh - pad.t - pad.b;
  const n = (sim ? sim.cfg.duracionH : Number($('#usoDur').value)) * 4, serie = sim ? sim.serie : [];
  const max = Math.max(4, ...serie.map((s) => s.atendidos + s.seFueron));
  c.strokeStyle = col('--line', '#d5dfe2'); c.fillStyle = col('--ink-2', '#4c636c'); c.font = '11px system-ui'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const y = pad.t + h - h * i / 4; c.beginPath(); c.moveTo(pad.l, y); c.lineTo(W - pad.r, y); c.stroke(); c.textAlign = 'right'; c.fillText(String(Math.round(max * i / 4)), pad.l - 6, y + 4); c.textAlign = 'left'; c.fillText(`${i * 25} %`, W - pad.r + 4, y + 4); }
  const bw = w / n;
  serie.forEach((s, i) => {
    const x = pad.l + i * bw + 2, ha = h * s.atendidos / max, hf = h * s.seFueron / max;
    c.fillStyle = col('--accent', '#0a8ea5'); c.fillRect(x, pad.t + h - ha, bw - 4, ha);
    c.fillStyle = '#f2a516'; c.fillRect(x, pad.t + h - ha - hf, bw - 4, hf);
  });
  if (serie.length) { c.strokeStyle = col('--eco', '#2c9e66'); c.lineWidth = 2.5; c.beginPath(); serie.forEach((s, i) => { const x = pad.l + (i + 0.5) * bw, y = pad.t + h - h * s.nivel; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
  c.fillStyle = col('--ink-2', '#4c636c'); c.textAlign = 'center';
  const ini = sim ? sim.cfg.inicioH : Number($('#usoInicio').value);
  for (let hh = 0; hh <= n / 4; hh++) c.fillText(horaTexto((ini + hh) * 3600).replace(':00', ''), pad.l + hh * 4 * bw, Hh - 8);
  c.textAlign = 'left';
}
function usoResumen() {
  const r = USO.sim.resumen(), box = $('#usoResumen'), cfg = USO.sim.cfg;
  const recs = [];
  if (r.sinServicioMin > 30) recs.push(`el bebedero estuvo ${f0(r.sinServicioMin)} min sin servicio esperando al proveedor: conviene un depósito más grande (por ejemplo 50 L), avisar al proveedor antes (al 35 % en lugar del 20 %) o sumar visitas al plan semanal`);
  if (r.colaMax >= 8) recs.push(`en los cambios de clase la fila llegó a ${r.colaMax} personas: un segundo bebedero cerca de las aulas reduciría la espera`);
  if (!recs.length) recs.push('el bebedero alcanzó para la demanda de este escenario');
  box.textContent = `En ${cfg.duracionH} h (${horaTexto(cfg.inicioH * 3600)} a ${r.hora}) el bebedero atendió a ${f0(r.atendidos)} personas (${f0(r.atendidosHora)} por hora), sirvió ${f1(r.litros)} L y evitó ${f0(r.botellas)} botellas plásticas (${f1(r.plasticoG / 1000)} kg de plástico y ${f1(r.co2Kg)} kg de CO₂e). El depósito de 25 L necesitó ${r.visitas} visita${r.visitas === 1 ? '' : 's'} del proveedor y ${f0(r.seFueron)} personas se fueron sin comprar. Conclusión: ${recs.join('; ')}.`;
  box.hidden = false;
}
setInterval(() => { if (USO.activo || !$('#tab-uso').hidden) usoPanel(false); }, 400);
usoBotones(); usoPanel(true);

renderEnergy();
// El letrero, la infografía y la nube se redibujan cuando cargan las fuentes
if (document.fonts) {
  Promise.all(['800 40px "Baloo 2"', '700 20px "Baloo 2"', '600 20px "Baloo 2"'].map(f => document.fonts.load(f)))
    .then(() => { repaintStatic.forEach(fn => fn()); drawChartsSoon(); }).catch(() => { });
}
loadingEl.hidden = true;
if (BRIDGE) window.parent.postMessage({ type: 'av-ready' }, '*');
requestAnimationFrame(t => { last = t; frame(t); });
applyTheme();

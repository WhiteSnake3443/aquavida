# Cuentas y tarjetas de prueba

Sólo existen en tu computadora y sólo sirven en el modo de prueba. Ninguna maneja dinero real.

## Las 2 cuentas de la pantalla de inicio

La pantalla de inicio de sesión muestra sólo estas dos; con un toque se entra directamente.

| Rol | Correo | Contraseña | Qué hace |
|---|---|---|---|
| **Comprador** | estudiante@aquavida.test | Botella-Azul-58 | Compra agua: RD$150 de saldo, Visa de prueba guardada e historial de 6 compras |
| **Administrador** | admin@aquavida.test | Gestor-Campus-86 | Panel de administración: dispensadores, ventas, niveles, temperatura, usuarios y eventos |

## Cuentas extra (sólo plataforma, para casos especiales y pruebas automáticas)

No aparecen en la pantalla de inicio; se usan escribiendo el correo y la contraseña.

| Correo | Contraseña | Qué permite probar |
|---|---|---|
| docente@aquavida.test | Termo-Verde-73 | RD$500 de saldo y Mastercard de prueba guardada |
| saldo.bajo@aquavida.test | Gota-Clara-41 | RD$6: no alcanza para 500 mL; su tarjeta guardada es rechazada por el banco |
| sin.saldo@aquavida.test | Vaso-Nuevo-29 | RD$0 y sin tarjetas: para agregar una tarjeta y recargar desde cero |

También puedes crear una cuenta nueva en «Crear cuenta».

## Tarjetas de prueba

Usa cualquier nombre, cualquier fecha futura (por ejemplo 12/30) y cualquier CVC de 3 dígitos.

| Número | Resultado al recargar |
|---|---|
| 4242 4242 4242 4242 | Visa · aprobada |
| 5555 5555 5555 4444 | Mastercard · aprobada |
| 4000 0000 0000 0002 | Visa · rechazada por el banco |
| 4000 0000 0000 9995 | Visa · fondos insuficientes |

Cualquier otro número se rechaza con el mensaje «Modo de prueba: sólo se aceptan tarjetas de prueba».
**Nunca escribas una tarjeta real.**

## Precios de prueba

| Volumen | Precio | Equivale a |
|---|---|---|
| 250 mL | RD$5 | media botellita |
| 500 mL | RD$8 | 1 botellita |
| 750 mL | RD$12 | 1½ botellitas |

Para volver a los saldos iniciales: detén el servidor, ejecuta `npm run reiniciar` y luego `npm start`.

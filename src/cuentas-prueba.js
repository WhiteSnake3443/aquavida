'use strict';
// Cuentas de prueba (sólo para el entorno local de demostración).
// Las contraseñas también están en CUENTAS-DE-PRUEBA.md. No uses estas cuentas en producción.
//
// La pantalla de inicio de sesión muestra sólo las cuentas con `etiqueta` (un comprador y un administrador).
// Las demás existen para las pruebas automáticas (saldo bajo, sin tarjetas, etc.) y se pueden usar escribiendo su correo.
const CUENTAS = [
  {
    email: 'estudiante@aquavida.test', password: 'Botella-Azul-58', name: 'Ana Estudiante', role: 'usuario',
    etiqueta: 'Comprador', descripcion: 'Compra agua con su saldo (RD$150) y su Visa de prueba',
    saldo: 150, tarjetas: [{ number: '4242424242424242', holder: 'Ana Estudiante' }], historial: true,
  },
  {
    email: 'admin@aquavida.test', password: 'Gestor-Campus-86', name: 'Administración AquaVida', role: 'admin',
    etiqueta: 'Administrador', descripcion: 'Ve los dispensadores, ventas, niveles y temperatura',
    saldo: 0, tarjetas: [],
  },
  {
    email: 'docente@aquavida.test', password: 'Termo-Verde-73', name: 'Luis Docente', role: 'usuario',
    descripcion: 'RD$500 de saldo y Mastercard de prueba guardada',
    saldo: 500, tarjetas: [{ number: '5555555555554444', holder: 'Luis Docente' }],
  },
  {
    email: 'saldo.bajo@aquavida.test', password: 'Gota-Clara-41', name: 'Carla Saldo Bajo', role: 'usuario',
    descripcion: 'RD$6: no alcanza para 500 mL; su tarjeta guardada es rechazada por el banco',
    saldo: 6, tarjetas: [{ number: '4000000000000002', holder: 'Carla Saldo Bajo' }],
  },
  {
    email: 'sin.saldo@aquavida.test', password: 'Vaso-Nuevo-29', name: 'Pedro Nuevo', role: 'usuario',
    descripcion: 'RD$0 y sin tarjetas: sirve para probar agregar una tarjeta y recargar',
    saldo: 0, tarjetas: [],
  },
];
module.exports = { CUENTAS };

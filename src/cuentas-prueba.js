'use strict';
// Cuentas de prueba (sólo para el entorno local de demostración).
// Las contraseñas también están en CUENTAS-DE-PRUEBA.md. No uses estas cuentas en producción.
const CUENTAS = [
  {
    email: 'estudiante@aquavida.test', password: 'Botella-Azul-58', name: 'Ana Estudiante', role: 'usuario',
    saldo: 150, descripcion: 'RD$150 de saldo, Visa de prueba guardada e historial de compras',
    tarjetas: [{ number: '4242424242424242', holder: 'Ana Estudiante' }], historial: true,
  },
  {
    email: 'docente@aquavida.test', password: 'Termo-Verde-73', name: 'Luis Docente', role: 'usuario',
    saldo: 500, descripcion: 'RD$500 de saldo y Mastercard de prueba guardada',
    tarjetas: [{ number: '5555555555554444', holder: 'Luis Docente' }],
  },
  {
    email: 'saldo.bajo@aquavida.test', password: 'Gota-Clara-41', name: 'Carla Saldo Bajo', role: 'usuario',
    saldo: 6, descripcion: 'RD$6: no alcanza para 500 mL; su tarjeta guardada es rechazada por el banco',
    tarjetas: [{ number: '4000000000000002', holder: 'Carla Saldo Bajo' }],
  },
  {
    email: 'sin.saldo@aquavida.test', password: 'Vaso-Nuevo-29', name: 'Pedro Nuevo', role: 'usuario',
    saldo: 0, descripcion: 'RD$0 y sin tarjetas: sirve para probar agregar una tarjeta y recargar',
    tarjetas: [],
  },
  {
    email: 'admin@aquavida.test', password: 'Gestor-Campus-86', name: 'Administración AquaVida', role: 'admin',
    saldo: 0, descripcion: 'Administrador: panel de dispensadores, pedidos, usuarios y eventos',
    tarjetas: [],
  },
];
module.exports = { CUENTAS };

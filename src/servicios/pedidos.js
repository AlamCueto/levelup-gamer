import api from './api.js';

// GET /api/v1/pedidos — Lista todas las órdenes/boletas (ADMIN y VENDEDOR)
export async function listarPedidos() {
  const respuesta = await api.get('/pedidos');
  return respuesta.data;
}

// GET /api/v1/pedidos/mis-pedidos — Historial de compras del cliente autenticado
export async function listarMisPedidos() {
  const respuesta = await api.get('/pedidos/mis-pedidos');
  return respuesta.data;
}

// GET /api/v1/pedidos/{id} — Obtiene el detalle de una orden específica
export async function obtenerPedido(id) {
  const respuesta = await api.get(`/pedidos/${id}`);
  return respuesta.data;
}

// POST /api/v1/pedidos — Crea una nueva compra con datos de despacho y descuenta stock en MySQL
export async function enviarPedido(carrito, datosEnvio) {
  const solicitud = {
    lineas: carrito.map((linea) => ({ productoId: linea.id, cantidad: linea.cantidad })),
  };

  if (datosEnvio && Object.keys(datosEnvio).length > 0) {
    solicitud.nombreCliente = datosEnvio.nombre || '';
    solicitud.apellidosCliente = datosEnvio.apellidos || '';
    solicitud.emailCliente = datosEnvio.email || '';
    solicitud.calle = datosEnvio.calle || '';
    solicitud.depto = datosEnvio.depto || '';
    solicitud.region = datosEnvio.region || '';
    solicitud.comuna = datosEnvio.comuna || '';
    solicitud.indicaciones = datosEnvio.indicaciones || '';
  }

  const respuesta = await api.post('/pedidos', solicitud);
  return respuesta.data;
}
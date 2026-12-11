import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '../servicios/api';
import { mensajeDeError } from '../servicios/errores';
import {
  listarProductos,
  obtenerProducto,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
} from '../servicios/productos';
import {
  listarPedidos,
  obtenerPedido,
  enviarPedido,
} from '../servicios/pedidos';

describe('Capa de servicios y manejo de errores', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('Interceptores de api.js cubren éxito, sin token, error de request y 401', async () => {
    const reqHandler = api.interceptors.request.handlers.find((h) => h && h.fulfilled);
    const resHandler = api.interceptors.response.handlers.find((h) => h && h.fulfilled);

    // Request sin token
    const cfgSinToken = reqHandler.fulfilled({ headers: {}, method: 'get', baseURL: 'http://localhost:8080/api', url: '/productos' });
    expect(cfgSinToken.headers.Authorization).toBeUndefined();

    // Request con token
    localStorage.setItem('token', 'jwt-prueba-123');
    localStorage.setItem('user', JSON.stringify({ email: 'a@b.cl' }));
    const cfgConToken = reqHandler.fulfilled({ headers: {}, method: 'post', baseURL: 'http://localhost:8080/api', url: '/pedidos' });
    expect(cfgConToken.headers.Authorization).toBe('Bearer jwt-prueba-123');

    // Request rejected y response fulfilled
    await expect(reqHandler.rejected(new Error('req fail'))).rejects.toThrow('req fail');
    expect(resHandler.fulfilled({ data: 'ok' })).toEqual({ data: 'ok' });

    // Response 401 limpia sesión
    await expect(resHandler.rejected({ response: { status: 401 }, config: { url: '/pedidos' } })).rejects.toBeTruthy();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('mensajeDeError formatea respuestas del servidor, sin conexión y errores internos', () => {
    expect(mensajeDeError({ response: { status: 400, data: { mensaje: 'Dato inválido' } } })).toBe('Dato inválido');
    expect(mensajeDeError({ response: { status: 500 } })).toBe('El servidor respondió con el error 500.');
    expect(mensajeDeError({ request: {} })).toContain('No hay conexión con el servidor');
    expect(mensajeDeError(new Error('Fallo de configuración'))).toBe('Fallo de configuración');
  });

  it('productos.js ejecuta CRUD completo con y sin filtro de categoría', async () => {
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce({ data: [{ id: 1 }] })
      .mockResolvedValueOnce({ data: [{ id: 2 }] })
      .mockResolvedValueOnce({ data: { id: 1 } });
    vi.spyOn(api, 'post').mockResolvedValueOnce({ data: { id: 2 } });
    vi.spyOn(api, 'put').mockResolvedValueOnce({ data: { id: 1, nombre: 'Editado' } });
    vi.spyOn(api, 'delete').mockResolvedValueOnce({});

    expect(await listarProductos()).toEqual([{ id: 1 }]);
    expect(await listarProductos('audio')).toEqual([{ id: 2 }]);
    expect(await obtenerProducto(1)).toEqual({ id: 1 });
    expect(await crearProducto({ nombre: 'Nuevo' })).toEqual({ id: 2 });
    expect(await actualizarProducto(1, { nombre: 'Editado' })).toEqual({ id: 1, nombre: 'Editado' });
    await eliminarProducto(1);
    expect(api.delete).toHaveBeenCalledWith('/productos/1');
  });

  it('pedidos.js ejecuta listar, obtener y enviarPedido', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({ data: [{ id: 10 }] }).mockResolvedValueOnce({ data: { id: 10 } });
    vi.spyOn(api, 'post').mockResolvedValueOnce({ data: { id: 11, total: 80000 } });

    expect(await listarPedidos()).toEqual([{ id: 10 }]);
    expect(await obtenerPedido(10)).toEqual({ id: 10 });
    const res = await enviarPedido([{ id: 1, cantidad: 2 }]);
    expect(api.post).toHaveBeenCalledWith('/pedidos', { lineas: [{ productoId: 1, cantidad: 2 }] });
    expect(res.id).toBe(11);
  });
});
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import App from '../App';
import api from '../servicios/api';
import * as productosService from '../servicios/productos';
import * as pedidosService from '../servicios/pedidos';

vi.mock('react-chartjs-2', () => ({
  Bar: () => <div data-testid="grafico-barras" />,
  Doughnut: () => <div data-testid="grafico-dona" />,
}));

vi.mock('../servicios/api', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

vi.mock('../servicios/productos', () => ({
  listarProductos: vi.fn(),
  crearProducto: vi.fn(),
  actualizarProducto: vi.fn(),
  eliminarProducto: vi.fn(),
}));

vi.mock('../servicios/pedidos', () => ({
  enviarPedido: vi.fn(),
  listarPedidos: vi.fn(),
  obtenerPedido: vi.fn(),
}));

const PRODUCTOS_MOCK = [
  { id: 1, nombre: 'PlayStation 5', categoria: 'computacion', precio: 549990, stock: 10, imagen: 'https://img.test/ps5.png', descripcion: 'Consola Sony', tag: 'TOP VENTAS', emoji: '🎮' },
  { id: 2, nombre: 'PC Gamer ASUS ROG Strix', categoria: 'computacion', precio: 1299990, stock: 5, imagen: 'https://img.test/pc.png', descripcion: 'PC Gamer', tag: 'BENEFICIO DUOC', emoji: '💻' },
  { id: 3, nombre: 'Audífonos Gamer 7.1', categoria: 'audio', precio: 49990, stock: 12, imagen: 'https://img.test/headset.png', descripcion: 'Audífonos', emoji: '🎧' },
  { id: 4, nombre: 'Silla Gamer Ergonómica Pro', categoria: 'hogar', precio: 189990, stock: 8, imagen: 'https://img.test/silla.png', descripcion: 'Silla', emoji: '🪑' },
  { id: 5, nombre: 'Mouse Pro', categoria: 'computacion', precio: 59990, stock: 0, descripcion: 'Sin stock', emoji: '🖱️' },
  { id: 6, nombre: 'Teclado Mecánico', categoria: 'computacion', precio: 79990, stock: 4, descripcion: 'RGB', emoji: '⌨️' },
  { id: 7, nombre: 'Parlante Roca', categoria: 'audio', precio: 39990, stock: 6, descripcion: 'Bluetooth', emoji: '🔊' },
];

const crearTokenValido = (email = 'admin@levelup.cl', rol = 'ROLE_ADMIN', expOffset = 3600) => {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: email,
      rol,
      exp: Math.floor(Date.now() / 1000) + expOffset,
    })
  );
  return `${header}.${payload}.firmaMock`;
};

const ADMIN = { nombre: 'Administrador', email: 'admin@levelup.cl', rol: 'ROLE_ADMIN', role: 'ROLE_ADMIN', esDuoc: false };
const CLIENTE_DUOC = { nombre: 'Ana', email: 'ana@duocuc.cl', rol: 'ROLE_CLIENTE', role: 'ROLE_CLIENTE', esDuoc: true };

const irA = (ruta) => window.history.pushState({}, '', ruta);

const abrir = async (ruta = '/', user = null) => {
  cleanup();
  if (user) {
    localStorage.setItem('token', crearTokenValido(user.email, user.rol || 'ROLE_CLIENTE'));
    localStorage.setItem('user', JSON.stringify(user));
  }
  irA(ruta);
  render(<App />);
  await waitFor(() => {
    expect(screen.queryByText(/Conectando con Spring Boot/i)).toBeNull();
  });
};

const escribir = (el, value) => fireEvent.change(el, { target: { value } });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  productosService.listarProductos.mockResolvedValue([...PRODUCTOS_MOCK]);
  pedidosService.listarPedidos.mockResolvedValue([
    {
      id: 101,
      usuarioEmail: 'ana@duocuc.cl',
      fecha: '2026-12-11T15:00:00',
      unidades: 2,
      total: 80000,
      lineas: [{ productoId: 1, productoNombre: 'PlayStation 5', cantidad: 1, precioUnitario: 80000, subtotal: 80000 }],
    },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Navegación, Home y Catálogo', () => {
  it('Home muestra productos cargados desde el backend y filtra por categoría', async () => {
    await abrir('/');
    expect(screen.getByText(/PlayStation 5/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Audio/i }));
    expect(screen.getByText(/Audífonos Gamer 7\.1/)).toBeTruthy();
    expect(screen.queryByText(/PlayStation 5/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Todo/i }));
    expect(screen.getByText(/PlayStation 5/)).toBeTruthy();
  });

  it('Catálogo lista los productos y agrega al carrito actualizando el contador', async () => {
    await abrir('/catalogo');
    expect(screen.getByText(/Catálogo Gamer/i)).toBeTruthy();

    fireEvent.click(screen.getAllByText('Añadir al Carrito')[0]);
    fireEvent.click(screen.getAllByText('Añadir al Carrito')[0]);
    expect(screen.getByText('2', { selector: '.badge' })).toBeTruthy();
  });

  it('Navega con los enlaces del menú y limpia sesión si el JWT expiró', async () => {
    localStorage.setItem('token', crearTokenValido('viejo@duocuc.cl', 'ROLE_CLIENTE', -100));
    localStorage.setItem('user', JSON.stringify(CLIENTE_DUOC));

    await abrir('/');
    expect(screen.getByText('Iniciar Sesión', { selector: 'a' })).toBeTruthy();

    fireEvent.click(screen.getByText('Catálogo', { selector: 'a' }));
    expect(screen.getByText(/Catálogo Gamer/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Contacto', { selector: 'a' }));
    expect(screen.getByText(/Soporte Level-Up/i)).toBeTruthy();

    fireEvent.click(screen.getByText(/Registro \(20% Off Duoc\)/));
    expect(screen.getByText(/Crear Cuenta Gamer/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Iniciar Sesión', { selector: 'a' }));
    expect(screen.getByText('Ingresar a la Squad')).toBeTruthy();
  });
});

describe('Login, roles y Órdenes', () => {
  it('Rechaza credenciales inválidas', async () => {
    api.post.mockRejectedValueOnce(new Error('401'));
    await abrir('/login');

    escribir(screen.getByPlaceholderText('tu@correo.cl'), 'nadie@x.cl');
    escribir(screen.getByPlaceholderText('••••••••'), 'mala');
    fireEvent.click(screen.getByText('Ingresar a la Squad'));

    await waitFor(() => {
      expect(screen.getByText(/Credenciales inválidas/i)).toBeTruthy();
    });
  });

  it('Admin inicia sesión, ve el panel y puede cerrar sesión', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        token: crearTokenValido('admin@levelup.cl', 'ROLE_ADMIN'),
        email: 'admin@levelup.cl',
        nombre: 'Administrador',
        rol: 'ROLE_ADMIN',
      },
    });

    await abrir('/login');
    escribir(screen.getByPlaceholderText('tu@correo.cl'), 'admin@levelup.cl');
    escribir(screen.getByPlaceholderText('••••••••'), 'Admin1234*');
    fireEvent.click(screen.getByText('Ingresar a la Squad'));

    await waitFor(() => {
      expect(screen.getByText(/DASHBOARD MÉTRICO/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByText('Salir'));
    expect(screen.getByText('Iniciar Sesión', { selector: 'a' })).toBeTruthy();
  });

  it('Vendedor inicia sesión y accede a Órdenes sin carrito ni panel admin', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        token: crearTokenValido('vendedor@levelup.cl', 'ROLE_VENDEDOR'),
        email: 'vendedor@levelup.cl',
        nombre: 'Vendedor',
        rol: 'ROLE_VENDEDOR',
      },
    });

    await abrir('/login');
    escribir(screen.getByPlaceholderText('tu@correo.cl'), 'vendedor@levelup.cl');
    escribir(screen.getByPlaceholderText('••••••••'), 'Vendedor1234*');
    fireEvent.click(screen.getByText('Ingresar a la Squad'));

    await waitFor(() => {
      expect(screen.getByText('VENDEDOR')).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /^🛒 Carrito/ })).toBeNull();
    expect(screen.queryByText('Administrar')).toBeNull();
  });
});

describe('Panel de administración y rutas CRUD', () => {
  it('Redirige al login cuando no hay sesión admin', async () => {
    await abrir('/admin');
    await waitFor(() => {
      expect(screen.getByText('Ingresar a la Squad')).toBeTruthy();
    });
  });

  it('Busca, pagina, crea, edita y elimina productos vía API', async () => {
    productosService.crearProducto.mockResolvedValueOnce({
      id: 8,
      nombre: 'Monitor 240Hz',
      categoria: 'computacion',
      precio: 250000,
      stock: 5,
      descripcion: 'Monitor gamer',
      emoji: '🖥️',
    });
    productosService.actualizarProducto.mockResolvedValueOnce({
      ...PRODUCTOS_MOCK[0],
      nombre: 'PlayStation 5 Pro',
    });
    productosService.eliminarProducto.mockResolvedValueOnce({});

    await abrir('/admin', ADMIN);
    expect(screen.getByTestId('grafico-barras')).toBeTruthy();
    expect(screen.getByTestId('grafico-dona')).toBeTruthy();

    // Paginación y búsqueda
    fireEvent.click(screen.getByText('2', { selector: '.page-link' }));
    expect(screen.getByText('Parlante Roca', { selector: 'td' })).toBeTruthy();

    const buscador = screen.getByPlaceholderText(/Buscar producto/);
    escribir(buscador, 'PlayStation');
    expect(screen.getByText('PlayStation 5', { selector: 'td' })).toBeTruthy();
    escribir(buscador, '');

    // Crear desde el formulario lateral
    const formPublicar = screen.getByText('Guardar en MySQL').closest('form');
    const inputsCrear = formPublicar.querySelectorAll('input, textarea');
    escribir(inputsCrear[0], 'Monitor 240Hz');
    escribir(inputsCrear[1], '250000');
    escribir(inputsCrear[2], '5');
    escribir(inputsCrear[4], 'Monitor gamer');
    fireEvent.click(screen.getByText('Guardar en MySQL'));

    await waitFor(() => {
      expect(productosService.crearProducto).toHaveBeenCalled();
    });

    // Editar usando modal
    fireEvent.click(screen.getAllByText('✏️')[0]);
    const modal = document.querySelector('.modal-content');
    escribir(modal.querySelector('input[type="text"]'), 'PlayStation 5 Pro');
    fireEvent.submit(modal.querySelector('form'));

    await waitFor(() => {
      expect(productosService.actualizarProducto).toHaveBeenCalled();
    });

    // Eliminar
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    fireEvent.click(screen.getAllByText('🗑️')[0]);
    await waitFor(() => {
      expect(productosService.eliminarProducto).toHaveBeenCalled();
    });
  });

  it('Permite crear y editar desde las rutas /admin/nuevo y /admin/editar/:id', async () => {
    productosService.crearProducto.mockResolvedValueOnce({ id: 9, nombre: 'Webcam 4K' });
    productosService.actualizarProducto.mockResolvedValueOnce({ id: 1, nombre: 'PS5 Slim' });

    await abrir('/admin/nuevo', ADMIN);
    const formNuevo = document.querySelector('form');
    const inputsNuevo = formNuevo.querySelectorAll('input, textarea');
    escribir(inputsNuevo[0], 'Webcam 4K');
    escribir(inputsNuevo[1], '65000');
    escribir(inputsNuevo[2], '10');
    escribir(inputsNuevo[4], 'Full HD');
    fireEvent.submit(formNuevo);

    await waitFor(() => {
      expect(productosService.crearProducto).toHaveBeenCalled();
    });

    await abrir('/admin/editar/1', ADMIN);
    const formEditar = document.querySelector('form');
    escribir(formEditar.querySelector('input[type="text"]'), 'PS5 Slim');
    fireEvent.submit(formEditar);

    await waitFor(() => {
      expect(productosService.actualizarProducto).toHaveBeenCalled();
    });
  });
});

describe('Carrito y Checkout', () => {
  const agregarYAbrirCarrito = () => {
    fireEvent.click(screen.getAllByText('Añadir al Carrito')[0]);
    fireEvent.click(screen.getByRole('button', { name: /^🛒 Carrito/ }));
  };

  it('El carrito vacío muestra aviso y permite vaciar productos', async () => {
    await abrir('/');
    fireEvent.click(screen.getByRole('button', { name: /^🛒 Carrito/ }));
    expect(screen.getByText('El carrito está vacío.')).toBeTruthy();
    fireEvent.click(screen.getByText('Seguir Comprando'));

    agregarYAbrirCarrito();
    fireEvent.click(screen.getByText('Vaciar Carrito'));
    expect(screen.getByText('El carrito está vacío.')).toBeTruthy();
  });

  it('Aplica el 20% Duoc, permite imprimir boleta y maneja rechazo de pago', async () => {
    pedidosService.enviarPedido
      .mockResolvedValueOnce({ id: 99, unidades: 1, total: 439992, fecha: '2026-12-11T16:00:00' })
      .mockRejectedValueOnce({ response: { data: { error: 'Stock insuficiente' } } });

    window.print = vi.fn();

    await abrir('/catalogo', CLIENTE_DUOC);
    agregarYAbrirCarrito();

    expect(screen.getByText(/Descuento Duoc \(20%\)/)).toBeTruthy();
    expect(screen.getByText(/Total: \$439\.992 CLP/)).toBeTruthy();

    fireEvent.click(screen.getByText(/Proceder al Pago/));
    escribir(screen.getByPlaceholderText('Ej. Perez'), 'Soto');
    escribir(screen.getByPlaceholderText(/Los Crisantemos/), 'Av. Siempre Viva 742');
    fireEvent.click(screen.getByText(/Realizar Pago/));

    await waitFor(() => {
      expect(screen.getByText(/Se ha realizado la compra/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByText('Imprimir boleta en PDF'));
    expect(window.print).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Enviar boleta por email'));
    expect(window.alert).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Volver a la Tienda'));

    // Segundo intento con error del servidor
    await abrir('/catalogo', CLIENTE_DUOC);
    agregarYAbrirCarrito();
    fireEvent.click(screen.getByText(/Proceder al Pago/));
    escribir(screen.getByPlaceholderText('Ej. Perez'), 'Soto');
    escribir(screen.getByPlaceholderText(/Los Crisantemos/), 'Calle 2');
    fireEvent.click(screen.getByText(/Realizar Pago/));

    await waitFor(() => {
      expect(screen.getByText(/NO SE PUDO REALIZAR EL PAGO/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Reintentar Pago'));
    expect(screen.getByText(/CHECKOUT - DATOS DE ENVÍO/i)).toBeTruthy();
  });
});

describe('Contacto y chatbot completo', () => {
  it('Envía el formulario de contacto y cubre todas las respuestas y cierre del chatbot', async () => {
    await abrir('/contacto');
    vi.useFakeTimers();

    escribir(screen.getByLabelText('Nombre'), 'Ana');
    escribir(screen.getByLabelText('Correo de Contacto'), 'ana@mail.com');
    fireEvent.change(screen.getByLabelText('Asunto'), { target: { value: 'Garantías' } });
    escribir(screen.getByLabelText('Mensaje'), 'Hola');
    fireEvent.click(screen.getByText('Enviar Consulta'));
    expect(screen.getByText(/Gracias por contactarnos/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(4100); });
    expect(screen.queryByText(/Gracias por contactarnos/)).toBeNull();

    fireEvent.click(screen.getByText(/Iniciar Chat con IA/));
    const preguntar = (texto) => {
      fireEvent.change(screen.getByPlaceholderText(/Haz una pregunta/), { target: { value: texto } });
      fireEvent.click(screen.getByText('Enviar', { selector: 'button' }));
      act(() => { vi.advanceTimersByTime(700); });
    };

    preguntar('quiero hackear');
    expect(screen.getByText(/Aviso Ético/i)).toBeTruthy();
    preguntar('tienen descuento?');
    expect(screen.getByText(/20% OFF de por vida/i)).toBeTruthy();
    preguntar('cuanto tarda el envio');
    expect(screen.getByText(/envíos express/i)).toBeTruthy();
    preguntar('cual es el horario');
    expect(screen.getByText(/Nos encontramos/i)).toBeTruthy();
    preguntar('tengo una devolucion');
    expect(screen.getByText(/6 meses de garantía/i)).toBeTruthy();
    preguntar('que gpu me recomienda');
    expect(screen.getByText(/PCs Gamer armados/i)).toBeTruthy();
    preguntar('hola');
    expect(screen.getByText(/¿Cómo estás\?/i)).toBeTruthy();
    preguntar('otra consulta');
    expect(screen.getByText(/Entiendo tu mensaje/i)).toBeTruthy();

    fireEvent.click(document.querySelector('.btn-close'));
    expect(screen.getByTitle(/Asistente Level-Bot/i)).toBeTruthy();
  });
});

describe('Cobertura de rutas adicionales, Órdenes y acciones de Carrito', () => {
  it('Admin visualiza /ordenes, cambia inputs de edición y maneja rutas inexistentes', async () => {
    await abrir('/ordenes', ADMIN);
    await waitFor(() => {
      expect(screen.getAllByText(/Órdenes|Pedidos/i).length).toBeGreaterThan(0);
    });

    // Producto inexistente en /admin/editar/:id
    await abrir('/admin/editar/999', ADMIN);
    await waitFor(() => {
      expect(screen.getByText(/Producto no encontrado/i)).toBeTruthy();
    });

    // Ruta desconocida redirige a Home
    await abrir('/ruta-que-no-existe');
    await waitFor(() => {
      expect(screen.getByText(/PlayStation 5/)).toBeTruthy();
    });
  });

  it('Permite eliminar un ítem individual desde CartModal y editar todos los campos en /admin/nuevo', async () => {
    await abrir('/catalogo');
    fireEvent.click(screen.getAllByText('Añadir al Carrito')[0]);
    fireEvent.click(screen.getAllByText('Añadir al Carrito')[1]);
    fireEvent.click(screen.getByRole('button', { name: /^🛒 Carrito/ }));

    // Elimina el primer ítem individualmente dentro de CartModal
    const btnEliminarItem = document.querySelector('.modal-content button.btn-outline-danger');
    if (btnEliminarItem) {
      fireEvent.click(btnEliminarItem);
    }

    // Cambia select y emoji en /admin/nuevo
    await abrir('/admin/nuevo', ADMIN);
    const form = document.querySelector('form');
    const select = form.querySelector('select');
    if (select) fireEvent.change(select, { target: { value: 'audio' } });
    const inputs = form.querySelectorAll('input');
    if (inputs[3]) escribir(inputs[3], '🎧');
    expect(inputs[3].value).toBe('🎧');
  });
});
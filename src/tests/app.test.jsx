import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CartProvider, useCart } from '../context/CartContext';
import { AuthProvider } from '../context/AuthContext';
import { ProductCard } from '../components/ProductCard';
import { ReviewSection } from '../components/ReviewSection';
import { RegistroForm } from '../components/RegistroForm';
import api from '../servicios/api';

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

const MOCK_IMAGE = 'https://via.placeholder.com/150';

const crearTokenValido = (email = 'alan@duocuc.cl', rol = 'ROLE_CLIENTE') => {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: email,
      rol,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.firmaMock`;
};

const renderConContextos = (ui) =>
  render(
    <AuthProvider>
      <CartProvider>{ui}</CartProvider>
    </AuthProvider>
  );

const TestCartComponent = () => {
  const { cart, addToCart, removeFromCart, clearCart, subtotal, descuentoDuoc, total } = useCart();
  return (
    <div>
      <span data-testid="cart-count">{cart.length}</span>
      <span data-testid="subtotal">{subtotal}</span>
      <span data-testid="descuento">{descuentoDuoc}</span>
      <span data-testid="total">{total}</span>
      <button data-testid="add-btn" onClick={() => addToCart({ id: '1', nombre: 'PS5', precio: 100000 })}>Add</button>
      <button data-testid="remove-btn" onClick={() => removeFromCart('1')}>Remove</button>
      <button data-testid="clear-btn" onClick={clearCart}>Clear</button>
    </div>
  );
};

describe('Batería de Pruebas Unitarias Frontend - Level-Up Gamer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  // PRUEBA 1: Verificación de renderizado básico de componente
  it('1. Debe renderizar correctamente el nombre del producto en ProductCard', () => {
    renderConContextos(
      <ProductCard id="1" nombre="PlayStation 5" precio={549990} descripcion="Test" imagen={MOCK_IMAGE} onAddToCart={() => {}} />
    );
    expect(screen.getByText('PlayStation 5')).toBeTruthy();
  });

  // PRUEBA 2: Interacción de evento y llamada a función por Props
  it('2. Debe invocar a la función onAddToCart al hacer clic en el botón Añadir al Carrito', () => {
    const spy = vi.fn();
    renderConContextos(
      <ProductCard id="1" nombre="PS5" precio={500000} descripcion="Test" imagen={MOCK_IMAGE} onAddToCart={spy} />
    );
    fireEvent.click(screen.getByText('Añadir al Carrito'));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ id: '1', nombre: 'PS5', precio: 500000 }));
  });

  // PRUEBA 3: Modificación del Estado Global (Carrito)
  it('3. Debe incrementar la cantidad de ítems del carrito al agregar un producto', () => {
    renderConContextos(<TestCartComponent />);
    fireEvent.click(screen.getByTestId('add-btn'));
    expect(screen.getByTestId('cart-count').textContent).toBe('1');
  });

  // PRUEBA 4: Regla de Negocio - Cálculo de Descuento Duoc (20%)
  it('4. Debe calcular exactamente el 20% de descuento Duoc UC sobre el subtotal', () => {
    const token = crearTokenValido('alan@duocuc.cl', 'ROLE_CLIENTE');
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify({ email: 'alan@duocuc.cl', nombre: 'Alan', rol: 'ROLE_CLIENTE', esDuoc: true }));

    renderConContextos(<TestCartComponent />);
    fireEvent.click(screen.getByTestId('add-btn'));
    expect(screen.getByTestId('subtotal').textContent).toBe('100000');
    expect(screen.getByTestId('descuento').textContent).toBe('20000');
    expect(screen.getByTestId('total').textContent).toBe('80000');
  });

  // PRUEBA 5: Eliminación de ítems del estado
  it('5. Debe eliminar un producto específico del carrito', () => {
    renderConContextos(<TestCartComponent />);
    fireEvent.click(screen.getByTestId('add-btn'));
    fireEvent.click(screen.getByTestId('remove-btn'));
    expect(screen.getByTestId('cart-count').textContent).toBe('0');
  });

  // PRUEBA 6: Limpieza total de estado
  it('6. Debe restablecer el carrito a cero al accionar la función vaciar', () => {
    renderConContextos(<TestCartComponent />);
    fireEvent.click(screen.getByTestId('add-btn'));
    fireEvent.click(screen.getByTestId('clear-btn'));
    expect(screen.getByTestId('cart-count').textContent).toBe('0');
  });

  // PRUEBA 7: Manipulación del DOM y publicación de opiniones
  it('7. Debe publicar una nueva reseña en el componente ReviewSection', () => {
    render(<ReviewSection />);
    const textarea = screen.getByPlaceholderText(/Escribe tu opinión/i);
    const btn = screen.getByText('Publicar Reseña');

    fireEvent.change(textarea, { target: { value: 'Excelente servicio gamer' } });
    fireEvent.click(btn);

    expect(screen.getByText('Excelente servicio gamer')).toBeTruthy();
  });

  // PRUEBA 8: Validación de Formularios (Contraseñas no coincidentes)
  it('8. Debe mostrar un mensaje de error si las contraseñas no coinciden en Registro', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegistroForm />
        </AuthProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText(/Nombre Completo/i), { target: { value: 'Alan' } });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), { target: { value: 'alan@duocuc.cl' } });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/Confirmar Contraseña/i), { target: { value: '654321' } });

    fireEvent.click(screen.getByRole('button', { name: /Registrarse/i }));
    expect(screen.getByText(/Las contraseñas no coinciden/i)).toBeTruthy();
  });

  // PRUEBA 9: Validación de dominio institucional Duoc y registro real
  it('9. Debe reconocer un correo @duocuc.cl y otorgar el beneficio del 20% Off', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        token: crearTokenValido('alan@duocuc.cl', 'ROLE_CLIENTE'),
        email: 'alan@duocuc.cl',
        nombre: 'Alan',
        rol: 'ROLE_CLIENTE',
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <RegistroForm />
        </AuthProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText(/Nombre Completo/i), { target: { value: 'Alan' } });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), { target: { value: 'alan@duocuc.cl' } });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/Confirmar Contraseña/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByLabelText(/Acepto los términos/i));

    expect(screen.getByText(/¡Correo Duoc UC Detectado!/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Registrarse/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/registro', {
        nombre: 'Alan',
        email: 'alan@duocuc.cl',
        password: '123456',
      });
    });
  });

  // PRUEBA 10: Renderizado condicional de Badges/Tags
  it('10. Debe mostrar la etiqueta BENEFICIO DUOC si el producto cuenta con la propiedad tag', () => {
    renderConContextos(
      <ProductCard id="1" nombre="PC ROG" precio={100} tag="BENEFICIO DUOC" tagClase="bg-success" imagen={MOCK_IMAGE} onAddToCart={() => {}} />
    );
    expect(screen.getByText('BENEFICIO DUOC')).toBeTruthy();
  });
});
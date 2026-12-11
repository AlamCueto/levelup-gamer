import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { RegistroForm } from '../components/RegistroForm';
import { ReviewSection } from '../components/ReviewSection';
import { ProductCard } from '../components/ProductCard';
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

const crearTokenValido = (email = 'ana@mail.com', rol = 'ROLE_CLIENTE') => {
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

const escribir = (el, value) => fireEvent.change(el, { target: { value } });

const conProveedores = (ui, ruta = '/') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path="/" element={ui} />
            <Route path="/login" element={<p>Pantalla login</p>} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RegistroForm (componente principal)', () => {
  const llenar = ({ nombre = 'Ana', email = 'ana@mail.com', pass = 'abcdef', conf = 'abcdef' } = {}) => {
    escribir(screen.getByLabelText(/Nombre Completo/), nombre);
    escribir(screen.getByLabelText(/Correo Electrónico/), email);
    escribir(screen.getByLabelText(/^Contraseña/), pass);
    escribir(screen.getByLabelText(/Confirmar Contraseña/), conf);
  };
  const enviar = () => fireEvent.submit(screen.getByRole('button', { name: /Registrar/ }).closest('form'));

  it('Exige todos los campos', () => {
    conProveedores(<RegistroForm />);
    enviar();
    expect(screen.getByText(/completa todos los campos/)).toBeTruthy();
  });

  it('Exige una contraseña de al menos 6 caracteres', () => {
    conProveedores(<RegistroForm />);
    llenar({ pass: '123', conf: '123' });
    enviar();
    expect(screen.getByText(/al menos 6 caracteres/)).toBeTruthy();
  });

  it('Exige aceptar los términos', () => {
    conProveedores(<RegistroForm />);
    llenar();
    enviar();
    expect(screen.getByText(/aceptar los términos/)).toBeTruthy();
  });

  it('Muestra error del servidor si el correo ya está registrado y permite cerrar el aviso', async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { error: 'El correo electrónico ya está registrado' } },
    });

    conProveedores(<RegistroForm />);
    llenar({ email: 'admin@levelup.cl' });
    fireEvent.click(screen.getByLabelText(/Acepto los términos/));
    enviar();

    await waitFor(() => {
      expect(screen.getByText(/ya está registrado/)).toBeTruthy();
    });

    fireEvent.click(screen.getByLabelText('Close alert'));
    expect(screen.queryByText(/ya está registrado/)).toBeNull();
  });

  it('Reconoce los dominios @duoc.cl, @duocuc.cl y @profesor.duoc.cl, pero no otros', () => {
    conProveedores(<RegistroForm />);
    const correo = screen.getByLabelText(/Correo Electrónico/);
    ['a@duoc.cl', 'a@duocuc.cl', 'a@profesor.duoc.cl'].forEach((c) => {
      escribir(correo, c);
      expect(screen.getByText(/Correo Duoc UC Detectado/)).toBeTruthy();
    });
    escribir(correo, 'a@gmail.com');
    expect(screen.queryByText(/Correo Duoc UC Detectado/)).toBeNull();
  });

  it('Registra en el backend y guarda sesión en localStorage', async () => {
    const token = crearTokenValido('ana@mail.com', 'ROLE_CLIENTE');
    api.post.mockResolvedValueOnce({
      data: {
        token,
        email: 'ana@mail.com',
        nombre: 'Ana',
        rol: 'ROLE_CLIENTE',
      },
    });

    conProveedores(<RegistroForm />);
    llenar();
    fireEvent.click(screen.getByLabelText(/Acepto los términos/));
    enviar();

    await waitFor(() => {
      expect(screen.getByText(/Tu cuenta fue creada en el servidor/)).toBeTruthy();
      expect(JSON.parse(localStorage.getItem('user')).email).toBe('ana@mail.com');
      expect(localStorage.getItem('token')).toBe(token);
    });
  });

  it('El enlace de inicio de sesión navega al login', () => {
    conProveedores(<RegistroForm />);
    fireEvent.click(screen.getByText(/Inicia sesión aquí/));
    expect(screen.getByText('Pantalla login')).toBeTruthy();
  });
});

describe('ReviewSection y ProductCard', () => {
  it('No publica reseñas con comentario vacío o solo espacios', () => {
    render(<ReviewSection />);
    const area = screen.getByPlaceholderText(/Escribe tu opinión/);
    escribir(area, '   ');
    fireEvent.submit(area.closest('form'));
    expect(screen.queryByText(/Reseña publicada/)).toBeNull();
  });

  it('Publica con la puntuación elegida y oculta el aviso tras 3 s', () => {
    vi.useFakeTimers();
    render(<ReviewSection />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '3' } });
    escribir(screen.getByPlaceholderText(/Escribe tu opinión/), 'Aceptable');
    fireEvent.click(screen.getByText('Publicar Reseña'));
    expect(screen.getByText('¡Reseña publicada con éxito!')).toBeTruthy();
    expect(screen.getByText('Aceptable')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(3100); });
    expect(screen.queryByText('¡Reseña publicada con éxito!')).toBeNull();
  });

  it('ProductCard formatea el precio en CLP y no muestra etiqueta sin tag', () => {
    conProveedores(<ProductCard id="9" nombre="Cable" precio={1500} imagen="x.png" descripcion="d" onAddToCart={() => {}} />);
    expect(screen.getByText('$1.500 CLP')).toBeTruthy();
    expect(document.querySelector('.badge')).toBeNull();
  });

  it('ProductCard muestra la etiqueta badge cuando tiene tag', () => {
    conProveedores(<ProductCard id="9" nombre="Cable" precio={1500} imagen="x.png" tag="NUEVO" onAddToCart={() => {}} />);
    expect(screen.getByText('NUEVO')).toBeTruthy();
  });
});
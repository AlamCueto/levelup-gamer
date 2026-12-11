import { createContext, useState, useContext } from 'react';
import api from '../servicios/api';

const AuthContext = createContext();

// Verifica si el JWT guardado sigue vigente (decodificando el payload Base64)
const tokenEsValido = (token) => {
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return false; // Token expirado
    }
    return true;
  } catch {
    return false;
  }
};

const construirUsuario = ({ token, email, nombre, rol }) => {
  const emailLower = (email || '').toLowerCase();
  const esDuoc =
    emailLower.endsWith('@duocuc.cl') || emailLower.endsWith('@profesor.duoc.cl');

  return {
    email,
    nombre: nombre || email,
    rol,
    role: rol,
    esDuoc,
    token,
  };
};

export const AuthProvider = ({ children }) => {
  // Restaura la sesión al recargar (F5) solo si existe un JWT válido
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser && tokenEsValido(token)) {
      return JSON.parse(savedUser);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return null;
  });

  // Registra un usuario real en POST /api/v1/auth/registro y guarda su JWT
  const register = async (newUser) => {
    try {
      const response = await api.post('/auth/registro', {
        nombre: newUser.nombre?.trim(),
        email: newUser.email?.trim(),
        password: newUser.password,
      });

      const { token, email: correoUsuario, nombre, rol } = response.data || {};
      if (!token) {
        return { success: false, message: 'No se recibió token del servidor.' };
      }

      const usuarioAutenticado = construirUsuario({
        token,
        email: correoUsuario || newUser.email.trim(),
        nombre: nombre || newUser.nombre.trim(),
        rol: rol || 'ROLE_CLIENTE',
      });

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(usuarioAutenticado));
      setUser(usuarioAutenticado);

      return { success: true, user: usuarioAutenticado };
    } catch (error) {
      const mensaje =
        error.response?.data?.error || 'No se pudo completar el registro.';
      return { success: false, message: mensaje };
    }
  };

  // Inicia sesión contra POST /api/v1/auth/login
  const login = async (email, password) => {
    try {
      const response = await api.post('/auth/login', {
        email: email.trim(),
        password,
      });

      const { token, email: correoUsuario, nombre, rol } = response.data || {};
      if (!token) {
        return null;
      }

      const usuarioAutenticado = construirUsuario({
        token,
        email: correoUsuario || email.trim(),
        nombre: nombre || correoUsuario || email.trim(),
        rol,
      });

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(usuarioAutenticado));
      setUser(usuarioAutenticado);

      return usuarioAutenticado;
    } catch {
      return null;
    }
  };

  // Renueva el token JWT activo contra POST /api/v1/auth/refresh
  const renovarToken = async () => {
    try {
      const response = await api.post('/auth/refresh');
      const { token, email, nombre, rol } = response.data || {};
      if (!token) return false;

      const usuarioActualizado = construirUsuario({ token, email, nombre, rol });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(usuarioActualizado));
      setUser(usuarioActualizado);
      return true;
    } catch {
      logout();
      return false;
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, register, renovarToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
import { createContext, useState, useContext, useEffect, useCallback } from 'react';import api from '../servicios/api';

const AuthContext = createContext();

// Decodifica el payload Base64Url del JWT
const decodificarPayload = (token) => {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

// Verifica si el JWT guardado sigue vigente
const tokenEsValido = (token) => {
  const payload = decodificarPayload(token);
  if (!payload) return false;
  if (payload.exp && payload.exp * 1000 < Date.now()) {
    return false; // Token expirado
  }
  return true;
};

// Extrae el rol firmado dentro del JWT (con respaldo por si un test usa un token mock)
const extraerRolDesdeToken = (token, rolFallback) => {
  const payload = decodificarPayload(token);
  if (!payload) return rolFallback || null;

  if (payload.rol) return payload.rol;
  if (payload.role) return payload.role;
  if (Array.isArray(payload.authorities) && payload.authorities.length > 0) {
    const primero = payload.authorities[0];
    return typeof primero === 'string' ? primero : primero.authority;
  }
  return rolFallback || null;
};

  const construirUsuario = ({ token, email, nombre, rol }) => {
  const payload = decodificarPayload(token);
  const correoFinal = payload?.sub || email || '';
  const rolFinal = extraerRolDesdeToken(token, rol);
  const emailLower = correoFinal.toLowerCase();
  const esDuoc =
    emailLower.endsWith('@duoc.cl') ||
    emailLower.endsWith('@duocuc.cl') ||
    emailLower.endsWith('@profesor.duoc.cl');

  return {
    email: correoFinal,
    nombre: nombre || correoFinal,
    rol: rolFinal,
    role: rolFinal,
    esDuoc,
    token,
  };
};

export const AuthProvider = ({ children }) => {
  // Restaura la sesión al recargar (F5) tomando el rol desde el JWT válido, no desde localStorage.user
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser && tokenEsValido(token)) {
      try {
        const parsed = JSON.parse(savedUser);
        return construirUsuario({
          token,
          email: parsed.email,
          nombre: parsed.nombre,
          rol: parsed.rol,
        });
      } catch {
        // Si el JSON guardado está corrupto, limpiamos
      }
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

  // Renueva automáticamente JWT cuando le quedan menos de 10 minutos para expirar
  useEffect(() => {
    if (!user?.token) return;
    const payload = decodificarPayload(user.token);
    if (!payload?.exp) return;

    const tiempoRestanteMs = payload.exp * 1000 - Date.now();
    const umbralRenovacionMs = 10 * 60 * 1000; // 10 minutos antes de expirar

    if (tiempoRestanteMs <= 0) {
      logout();
      return;
    }

    if (tiempoRestanteMs <= umbralRenovacionMs) {
      renovarToken();
      return;
    }

    const timer = setTimeout(() => {
      renovarToken();
    }, tiempoRestanteMs - umbralRenovacionMs);

    return () => clearTimeout(timer);
  }, [user?.token]);

  return (
    <AuthContext.Provider value={{ user, login, logout, register, renovarToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

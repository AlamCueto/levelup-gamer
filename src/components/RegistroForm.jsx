import React, { useState } from 'react';
import { Form, Button, Card, Alert, Badge, Row, Col } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export const RegistroForm = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: '',
    confirmPassword: '',
    aceptaTerminos: false
  });
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [cargando, setCargando] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const emailLower = formData.email.trim().toLowerCase();
  const esDuoc =
    emailLower.endsWith('@duoc.cl') ||
    emailLower.endsWith('@duocuc.cl') ||
    emailLower.endsWith('@profesor.duoc.cl');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { nombre, email, password, confirmPassword, aceptaTerminos } = formData;

    if (!nombre.trim() || !email.trim() || !password || !confirmPassword) {
      setMensaje({ tipo: 'danger', texto: 'Por favor completa todos los campos requeridos.' });
      return;
    }

    if (password.length < 6) {
      setMensaje({ tipo: 'danger', texto: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    if (password !== confirmPassword) {
      setMensaje({ tipo: 'danger', texto: 'Las contraseñas no coinciden.' });
      return;
    }

    if (!aceptaTerminos) {
      setMensaje({ tipo: 'warning', texto: 'Debes aceptar los términos y condiciones.' });
      return;
    }

    setCargando(true);
    const res = await register({
      nombre,
      email,
      password
    });
    setCargando(false);

    if (!res.success) {
      setMensaje({ tipo: 'danger', texto: res.message });
      return;
    }

    setMensaje({
      tipo: 'success',
      texto: `¡Bienvenido/a ${nombre.trim()}! Tu cuenta fue creada en el servidor. Redirigiendo...`
    });
    setTimeout(() => navigate('/'), 1000);
  };

  return (
    <div className="my-4">
      <Card bg="dark" text="white" className="border-secondary shadow-lg overflow-hidden">
        <Row className="g-0">
          <Col lg={5} className="bg-dark p-4 p-md-5 d-flex flex-column justify-content-between border-end border-secondary">
            <div>
              <Badge bg="success" className="mb-3 px-3 py-2 fs-6">
                SQUAD GAMER DUOC
              </Badge>
              <h2 className="display-6 fw-bold neon-green mb-3">SUBE DE NIVEL CON TU CUENTA</h2>
              <p className="text-light fs-6 mb-4" style={{ color: '#cccccc' }}>
                Regístrate hoy para obtener beneficios exclusivos en periféricos, consolas y armado de PCs.
              </p>

              <div className="d-flex flex-column gap-3">
                <div className="d-flex align-items-center gap-3">
                  <span className="fs-3">🎓</span>
                  <div>
                    <h6 className="mb-0 fw-bold text-white">Descuento Exclusivo Duoc UC</h6>
                    <small className="text-light" style={{ color: '#aaaaaa' }}>20% OFF permanente utilizando tu correo institucional.</small>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-3">
                  <span className="fs-3">🚀</span>
                  <div>
                    <h6 className="mb-0 fw-bold text-white">Envíos Prioritarios Express</h6>
                    <small className="text-light" style={{ color: '#aaaaaa' }}>Despachos en 24-48 horas hábiles a todo Chile.</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-top border-secondary text-center text-lg-start">
              <small className="text-light" style={{ color: '#888888' }}>¿Ya eres parte del equipo?</small> <br />
              <Button variant="link" onClick={() => navigate('/login')} className="text-info p-0 fw-bold text-decoration-none">
                Inicia sesión aquí →
              </Button>
            </div>
          </Col>

          <Col lg={7} className="p-4 p-md-5">
            <h3 className="neon-green mb-1 fw-bold">Crear Cuenta Gamer</h3>
            <p className="text-light mb-4 small" style={{ color: '#aaaaaa' }}>Ingresa tus datos para configurar tu perfil de jugador</p>

            {mensaje.texto && (
              <Alert variant={mensaje.tipo} onClose={() => setMensaje({ tipo: '', texto: '' })} dismissible>
                {mensaje.texto}
              </Alert>
            )}

            {esDuoc && (
              <Alert variant="success" className="bg-dark border-success text-success d-flex align-items-center gap-3 mb-4">
                <span className="fs-2">🎉</span>
                <div>
                  <strong className="d-block text-white">¡Correo Duoc UC Detectado!</strong>
                  <span className="small text-success fw-bold">Beneficio aplicado: Tendrás 20% OFF de por vida en todas tus compras.</span>
                </div>
              </Alert>
            )}

            <Form onSubmit={handleSubmit}>
              <Row>
                <Col md={12} className="mb-3">
                  <Form.Label htmlFor="nombre" className="text-light small fw-bold">Nombre Completo *</Form.Label>
                  <Form.Control
                    id="nombre"
                    type="text"
                    name="nombre"
                    autoComplete="name"
                    placeholder="Ej. Constanza Silva"
                    value={formData.nombre}
                    onChange={handleChange}
                    className="bg-dark text-white border-secondary py-2"
                    required
                  />
                  <Form.Text className="text-secondary">
                    Sugerencia: Ingresa tu nombre y apellido tal como aparecerán en tu boleta.
                  </Form.Text>
                </Col>

                <Col md={12} className="mb-3">
                  <Form.Label htmlFor="email" className="text-light small fw-bold">Correo Electrónico *</Form.Label>
                  <Form.Control
                    id="email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="ejemplo@duocuc.cl o correo personal"
                    value={formData.email}
                    onChange={handleChange}
                    className="bg-dark text-white border-secondary py-2"
                    required
                  />
                  <Form.Text className="text-secondary">
                    Sugerencia: Usa tu correo @duocuc.cl o @profesor.duoc.cl para activar el 20% OFF automático.
                  </Form.Text>
                </Col>

                <Col md={6} className="mb-3">
                  <Form.Label htmlFor="password" className="text-light small fw-bold">Contraseña *</Form.Label>
                  <Form.Control
                    id="password"
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres"
                    value={formData.password}
                    onChange={handleChange}
                    className="bg-dark text-white border-secondary py-2"
                    required
                  />
                </Col>

                <Col md={6} className="mb-3">
                  <Form.Label htmlFor="confirmPassword" className="text-light small fw-bold">Confirmar Contraseña *</Form.Label>
                  <Form.Control
                    id="confirmPassword"
                    type="password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    placeholder="Repite tu contraseña"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="bg-dark text-white border-secondary py-2"
                    required
                  />
                </Col>

                <Col md={12} className="mb-4">
                  <Form.Check
                    type="checkbox"
                    id="aceptaTerminos"
                    name="aceptaTerminos"
                    label={<span className="text-light small" style={{ color: '#cccccc' }}>Acepto los términos de servicio de Level-Up Gamer</span>}
                    checked={formData.aceptaTerminos}
                    onChange={handleChange}
                  />
                </Col>
              </Row>

              <Button variant="success" type="submit" disabled={cargando} className="btn-neon-green w-100 py-2 fs-6 fw-bold">
                {cargando
                  ? 'Registrando cuenta...'
                  : esDuoc
                    ? '⚡ Registrarse y Activar 20% OFF Duoc'
                    : 'Registrar Cuenta Gamer'}
              </Button>
            </Form>
          </Col>
        </Row>
      </Card>
    </div>
  );
};
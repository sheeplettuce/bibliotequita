import { useState } from 'react';

// Campos de contraseña: mismo aspecto que los demás inputs de la app
const campo = {
  font: '17px Helvetica, Arial, sans-serif', color: '#2b1c12', background: '#f1e5c6',
  border: '1px solid #6e4e2c', borderBottomWidth: 2, borderRadius: 1, padding: '7px 9px', minWidth: 0,
};

export default function Login({ onEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, contrasena }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(datos.error || 'No se pudo iniciar sesión');
      onEntrar(datos); // { token, empleado: { _id, nombre, permisos, usuario } }
    } catch (err) {
      setError(err.message === 'Failed to fetch'
        ? 'No hay conexión con el servidor. Revisa que npm run server esté corriendo.'
        : err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div style={{ position: 'relative', zIndex: 1, minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px 16px' }}>
      <form className="ficha registro" onSubmit={enviar} style={{ width: '100%' }}>
        <h2>Biblioteca</h2>
        <p className="nota">Entra con tu usuario de empleado.</p>
        <label>Usuario
          <input required autoFocus type="text" autoComplete="username" value={usuario}
            onChange={(e) => setUsuario(e.target.value)} />
        </label>
        <label>Contraseña
          <input required type="password" autoComplete="current-password" style={campo} value={contrasena}
            onChange={(e) => setContrasena(e.target.value)} />
        </label>
        {error && <p role="alert" className="aviso mal" style={{ margin: 0 }}>{error}</p>}
        <div className="acciones">
          <button className="btn" disabled={enviando}>{enviando ? 'Entrando' : 'Entrar'}</button>
        </div>
      </form>
    </div>
  );
}

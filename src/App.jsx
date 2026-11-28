import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import Peces from './Peces.jsx';
import Login from './Login.jsx';

const fecha = (d) =>
  d ? new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin devolver';

const CAMPOS = {
  libro: [['titulo', 'Título'], ['autor', 'Autor'], ['editorial', 'Editorial'],
    ['anio', 'Año de publicación', 'number'], ['categoria', 'Categoría']],
  empleado: [['nombre', 'Nombre del empleado']],
  prestamo: [['idSolicitante', 'Identificación de quien recibe el libro']],
};

function Ficha({ titulo, campos, inicial = {}, extra, guardar, cerrar, boton }) {
  const [v, setV] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [cerrar]);
  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    await guardar(v);
    setEnviando(false);
  };
  return (
    <div className="velo" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <form className="ficha registro" onSubmit={enviar}>
        <h2>{titulo}</h2>
        {campos.map(([k, etiqueta, tipo]) => (
          <label key={k}>{etiqueta}
            <input required autoFocus={k === campos[0][0]} type={tipo || 'text'} value={v[k] ?? ''}
              {...(tipo === 'number' ? { min: 1000, max: 2100 } : {})}
              onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </label>
        ))}
        {extra && extra(v, setV)}
        <div className="acciones">
          <button type="button" className="btn suave" onClick={cerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{boton}</button>
        </div>
      </form>
    </div>
  );
}

export default function App() {
  const [libros, setLibros] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [prestamos, setPrestamos] = useState([]);
  const [vista, setVista] = useState('catalogo');
  const [sesion, setSesion] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sesion')); } catch { return null; }
  });
  const empleadoId = sesion?._id;
  const [panel, setPanel] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [falla, setFalla] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [f, setF] = useState({ texto: '', categoria: '', soloEstante: false, soloActivos: true });

  const cargar = useCallback(async () => {
    try {
      const [l, u, p] = await Promise.all([api('/libros'), api('/usuarios'), api('/prestamos')]);
      setLibros(l); setUsuarios(u); setPrestamos(p); setFalla('');
    } catch (e) { setFalla(e.message); }
  }, []);
  useEffect(() => { if (sesion) cargar(); }, [cargar, sesion]);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const empleado = usuarios.find((u) => u._id === empleadoId) ?? sesion;
  const entrar = ({ token, empleado: e }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('sesion', JSON.stringify(e));
    setSesion(e);
  };
  const salir = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('sesion');
    setSesion(null); setUsuarios([]); setLibros([]); setPrestamos([]);
  };
  const puedeEliminar = !!empleado?.permisos?.puedeEliminar;
  const activos = prestamos.filter((p) => !p.fechaDevolucion).length;
  const categorias = useMemo(() => [...new Set(libros.map((l) => l.categoria))].sort(), [libros]);
  const visibles = useMemo(() => {
    const q = f.texto.trim().toLowerCase();
    return libros.filter((l) =>
      (!q || [l.titulo, l.autor, l.editorial].some((c) => c.toLowerCase().includes(q))) &&
      (!f.categoria || l.categoria === f.categoria) && (!f.soloEstante || l.disponible));
  }, [libros, f]);
  const prestVisibles = prestamos.filter((p) => !f.soloActivos || !p.fechaDevolucion);

  const hacer = async (fn, ok) => {
    try { await fn(); await cargar(); setPanel(null); setConfirmar(''); setAviso({ texto: ok }); }
    catch (e) { setAviso({ texto: e.message, error: true }); }
  };
  const borrar = (id, ruta, ok) => confirmar === id ? (
    <span className="confirma">¿Eliminar?{' '}
      <button className="enlace peligro" onClick={() => hacer(() => api(ruta, { method: 'DELETE', empleado: empleadoId }), ok)}>Sí</button>{' '}
      <button className="enlace" onClick={() => setConfirmar('')}>No</button></span>
  ) : (
    <button className="enlace peligro" disabled={!puedeEliminar}
      title={puedeEliminar ? undefined : `${empleado?.nombre ?? 'Este empleado'} no tiene permiso para eliminar`}
      onClick={() => setConfirmar(id)}>Eliminar</button>
  );

  const guardarLibro = (d) => hacer(() => api(d._id ? `/libros/${d._id}` : '/libros', {
    method: d._id ? 'PUT' : 'POST',
    body: { titulo: d.titulo, autor: d.autor, editorial: d.editorial, anio: Number(d.anio), categoria: d.categoria },
  }), d._id ? 'Libro actualizado' : 'Libro registrado');

  if (!sesion) return (<><Peces /><Login onEntrar={entrar} /></>);

  return (
    <>
      <Peces />
      <div className="sitio">
        <header className="cabecera">
          <div>
            <h1>Biblioteca</h1>
            <p>Acervo y préstamos</p>
          </div>
          <div className="turno">Sesión de {empleado?.nombre}
            <button className="btn suave" onClick={salir}>Cerrar sesión</button>
          </div>
        </header>

        <nav className="baldosas" aria-label="Secciones">
          <button className={vista === 'catalogo' ? 'baldosa activa' : 'baldosa'} onClick={() => setVista('catalogo')}>
            <b>Catálogo</b><small>{libros.length} libros, {libros.filter((l) => !l.disponible).length} prestados</small>
          </button>
          <button className={vista === 'prestamos' ? 'baldosa activa' : 'baldosa'} onClick={() => setVista('prestamos')}>
            <b>Préstamos</b><small>{activos} sin devolver</small>
          </button>
          <button className={vista === 'empleados' ? 'baldosa activa' : 'baldosa'} onClick={() => setVista('empleados')}>
            <b>Empleados</b><small>{usuarios.length} registrados</small>
          </button>
        </nav>

        {aviso && <p role={aviso.error ? 'alert' : 'status'} className={`aviso ${aviso.error ? 'mal' : 'bien'}`}>{aviso.texto}</p>}
        {falla && (
          <p role="alert" className="aviso mal">
            No hay conexión con el servidor. Revisa que <code>npm run server</code> esté corriendo y que
            MONGODB_URI del archivo .env sea la de tu clúster. Detalle: {falla}
          </p>
        )}

        <main>
          {vista === 'catalogo' && (
            <section className="ficha">
              <div className="barra">
                <input type="search" aria-label="Buscar" placeholder="Buscar por título, autor o editorial"
                  value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
                <select aria-label="Categoría" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
                  <option value="">Todas las categorías</option>
                  {categorias.map((c) => <option key={c}>{c}</option>)}
                </select>
                <label className="marca"><input type="checkbox" checked={f.soloEstante}
                  onChange={(e) => setF({ ...f, soloEstante: e.target.checked })} /> Solo en estante</label>
                <button className="btn" onClick={() => setPanel({ tipo: 'libro' })}>Registrar libro</button>
              </div>
              <div className="desliza">
                <table>
                  <thead><tr><th>Título</th><th>Autor</th><th>Editorial</th><th>Año</th><th>Categoría</th><th>Estado</th><th /></tr></thead>
                  <tbody>
                    {visibles.map((l) => (
                      <tr key={l._id}>
                        <td className="titulo">{l.titulo}</td><td>{l.autor}</td><td>{l.editorial}</td>
                        <td>{l.anio}</td><td>{l.categoria}</td>
                        <td><span className={`sello ${l.disponible ? 'libre' : 'fuera'}`}>{l.disponible ? 'En estante' : 'Prestado'}</span></td>
                        <td className="acc">
                          <button className="enlace" disabled={!l.disponible || !empleado} onClick={() => setPanel({ tipo: 'prestar', libro: l })}>Prestar</button>
                          <button className="enlace" onClick={() => setPanel({ tipo: 'libro', libro: l })}>Editar</button>
                          {borrar(l._id, `/libros/${l._id}`, 'Libro eliminado')}
                        </td>
                      </tr>
                    ))}
                    {!visibles.length && <tr><td colSpan="7" className="vacio">
                      {libros.length ? 'Ningún libro coincide con esos filtros. Quita alguno para ver más.' : 'Todavía no hay libros. Registra el primero con el botón de arriba.'}
                    </td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {vista === 'prestamos' && (
            <section className="ficha">
              <div className="barra">
                <label className="marca"><input type="checkbox" checked={f.soloActivos}
                  onChange={(e) => setF({ ...f, soloActivos: e.target.checked })} /> Solo los que siguen sin devolver</label>
              </div>
              <div className="desliza">
                <table>
                  <thead><tr><th>Libro</th><th>Lo recibió</th><th>Lo autorizó</th><th>Prestado</th><th>Devuelto</th><th /></tr></thead>
                  <tbody>
                    {prestVisibles.map((p) => (
                      <tr key={p._id}>
                        <td className="titulo">{p.libro ?? 'Libro eliminado'}</td><td>{p.idSolicitante}</td><td>{p.empleado ?? 'Empleado eliminado'}</td>
                        <td>{fecha(p.fechaPrestamo)}</td><td>{fecha(p.fechaDevolucion)}</td>
                        <td className="acc">
                          {!p.fechaDevolucion && <button className="enlace" onClick={() => hacer(() => api(`/prestamos/${p._id}/devolver`, { method: 'PATCH' }), 'Devolución registrada')}>Registrar devolución</button>}
                          {borrar(p._id, `/prestamos/${p._id}`, 'Préstamo eliminado')}
                        </td>
                      </tr>
                    ))}
                    {!prestVisibles.length && <tr><td colSpan="6" className="vacio">No hay préstamos que mostrar. Los nuevos se registran desde el catálogo, con «Prestar».</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {vista === 'empleados' && (
            <section className="ficha">
              <div className="barra"><button className="btn" onClick={() => setPanel({ tipo: 'empleado' })}>Registrar empleado</button></div>
              <div className="desliza">
                <table>
                  <thead><tr><th>Nombre</th><th>Permisos</th><th /></tr></thead>
                  <tbody>
                    {usuarios.map((u) => (
                      <tr key={u._id}>
                        <td className="titulo">{u.nombre}</td>
                        <td>{u.permisos?.puedeEliminar ? 'Puede eliminar registros' : 'Consulta y presta, sin eliminar'}</td>
                        <td className="acc">{borrar(u._id, `/usuarios/${u._id}`, 'Empleado eliminado')}</td>
                      </tr>
                    ))}
                    {!usuarios.length && <tr><td colSpan="3" className="vacio">No hay empleados registrados. Registra uno para poder autorizar préstamos.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>

      {panel?.tipo === 'libro' && (
        <Ficha titulo={panel.libro ? 'Editar libro' : 'Registrar libro'} campos={CAMPOS.libro}
          inicial={panel.libro || {}} boton="Guardar libro" cerrar={() => setPanel(null)} guardar={guardarLibro} />
      )}
      {panel?.tipo === 'prestar' && (
        <Ficha titulo={`Prestar «${panel.libro.titulo}»`} campos={CAMPOS.prestamo} boton="Registrar préstamo"
          extra={() => <p className="nota">Lo autoriza {empleado?.nombre}. La fecha de hoy se guarda sola.</p>}
          cerrar={() => setPanel(null)}
          guardar={(d) => hacer(() => api('/prestamos', { method: 'POST',
            body: { libroId: panel.libro._id, idSolicitante: d.idSolicitante, idEmpleado: empleadoId } }), 'Préstamo registrado')} />
      )}
      {panel?.tipo === 'empleado' && (
        <Ficha titulo="Registrar empleado" campos={CAMPOS.empleado} boton="Guardar empleado" cerrar={() => setPanel(null)}
          extra={(v, set) => (
            <label className="marca"><input type="checkbox" checked={!!v.puedeEliminar}
              onChange={(e) => set({ ...v, puedeEliminar: e.target.checked })} /> Puede eliminar registros</label>
          )}
          guardar={(d) => hacer(() => api('/usuarios', { method: 'POST',
            body: { nombre: d.nombre, permisos: { puedeEliminar: !!d.puedeEliminar } } }), 'Empleado registrado')} />
      )}
    </>
  );
}

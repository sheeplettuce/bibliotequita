import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.DB_NAME || 'BibliotecaBD');
const col = (n) => db.collection(n);
const app = express();
app.use(cors(), express.json());

const httpError = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).then((r) => res.json(r)).catch(next);
const oid = (v) => {
  if (!ObjectId.isValid(v)) throw httpError(400, 'Identificador inválido');
  return new ObjectId(v);
};
const texto = (v, campo) => {
  if (typeof v !== 'string' || !v.trim()) throw httpError(400, `Falta el campo «${campo}»`);
  return v.trim();
};
const libroDe = (b) => {
  const anio = Number(b.anio);
  if (!Number.isInteger(anio) || anio < 1000 || anio > 2100)
    throw httpError(400, 'El año debe ser un número entero de cuatro cifras');
  return {
    titulo: texto(b.titulo, 'título'),
    autor: texto(b.autor, 'autor'),
    editorial: texto(b.editorial, 'editorial'),
    anio,
    categoria: texto(b.categoria, 'categoría'),
  };
};
// Las funciones que eliminan registros las autoriza el empleado en turno (cabecera x-empleado-id)
async function exigirPermiso(req) {
  const id = req.get('x-empleado-id');
  const emp = ObjectId.isValid(id) ? await col('usuarios').findOne({ _id: new ObjectId(id) }) : null;
  if (!emp?.permisos?.puedeEliminar)
    throw httpError(403, 'Este empleado no tiene permiso para eliminar registros');
}

const SECRETO = process.env.JWT_SECRET;
if (!SECRETO) throw new Error('Falta JWT_SECRET en el archivo .env');

app.post('/api/login', wrap(async (req) => {
  const usuario = texto(req.body.usuario, 'usuario').toLowerCase();
  const emp = await col('usuarios').findOne({ usuario });
  const ok = emp?.contrasena && (await bcrypt.compare(String(req.body.contrasena ?? ''), emp.contrasena));
  if (!ok) throw httpError(401, 'Usuario o contraseña incorrectos');
  const { contrasena, ...empleado } = emp;
  return { token: jwt.sign({ id: String(emp._id) }, SECRETO, { expiresIn: '8h' }), empleado };
}));

app.use('/api', (req, _res, next) => {
  try {
    const token = (req.get('authorization') || '').replace(/^Bearer /, '');
    req.headers['x-empleado-id'] = jwt.verify(token, SECRETO).id;
    next();
  } catch {
    next(httpError(401, 'Tu sesión venció. Vuelve a iniciar sesión'));
  }
});

// Libros
app.get('/api/libros', wrap(() => col('libros').find().sort({ titulo: 1 }).toArray()));
app.post('/api/libros', wrap(async (req) => {
  await col('libros').insertOne({ ...libroDe(req.body), disponible: true });
  return { ok: true };
}));
app.put('/api/libros/:id', wrap(async (req) => {
  const r = await col('libros').updateOne({ _id: oid(req.params.id) }, { $set: libroDe(req.body) });
  if (!r.matchedCount) throw httpError(404, 'El libro ya no existe');
  return { ok: true };
}));
app.delete('/api/libros/:id', wrap(async (req) => {
  await exigirPermiso(req);
  const id = oid(req.params.id);
  if (await col('prestamos').findOne({ libroId: id, fechaDevolucion: null }))
    throw httpError(409, 'No se puede eliminar un libro que está prestado');
  await col('libros').deleteOne({ _id: id });
  return { ok: true };
}));

// Usuarios (empleados)
app.get('/api/usuarios', wrap(() => col('usuarios').find({}, { projection: { contrasena: 0 } }).sort({ nombre: 1 }).toArray()));
app.post('/api/usuarios', wrap(async (req) => {
  await col('usuarios').insertOne({
    nombre: texto(req.body.nombre, 'nombre'),
    permisos: { puedeEliminar: req.body.permisos?.puedeEliminar === true },
  });
  return { ok: true };
}));
app.delete('/api/usuarios/:id', wrap(async (req) => {
  await exigirPermiso(req);
  const id = oid(req.params.id);
  if (await col('prestamos').findOne({ idEmpleado: id }))
    throw httpError(409, 'Este empleado autorizó préstamos y no se puede eliminar');
  await col('usuarios').deleteOne({ _id: id });
  return { ok: true };
}));

// Préstamos
app.get('/api/prestamos', wrap(() => col('prestamos').aggregate([
  { $lookup: { from: 'libros', localField: 'libroId', foreignField: '_id', as: 'libro' } },
  { $lookup: { from: 'usuarios', localField: 'idEmpleado', foreignField: '_id', as: 'empleado' } },
  { $addFields: { libro: { $first: '$libro.titulo' }, empleado: { $first: '$empleado.nombre' } } },
  { $sort: { fechaPrestamo: -1 } },
]).toArray()));
app.post('/api/prestamos', wrap(async (req) => {
  const libroId = oid(req.body.libroId);
  const idEmpleado = oid(req.body.idEmpleado);
  const idSolicitante = texto(req.body.idSolicitante, 'identificación');
  const libro = await col('libros').findOneAndUpdate(
    { _id: libroId, disponible: true }, { $set: { disponible: false } });
  if (!libro) throw httpError(409, 'Ese libro ya está prestado o no existe');
  await col('prestamos').insertOne({
    libroId, idSolicitante, idEmpleado, fechaPrestamo: new Date(), fechaDevolucion: null,
  });
  return { ok: true };
}));
app.patch('/api/prestamos/:id/devolver', wrap(async (req) => {
  const p = await col('prestamos').findOneAndUpdate(
    { _id: oid(req.params.id), fechaDevolucion: null }, { $set: { fechaDevolucion: new Date() } });
  if (!p) throw httpError(409, 'Ese préstamo ya fue devuelto o no existe');
  await col('libros').updateOne({ _id: p.libroId }, { $set: { disponible: true } });
  return { ok: true };
}));
app.delete('/api/prestamos/:id', wrap(async (req) => {
  await exigirPermiso(req);
  const p = await col('prestamos').findOne({ _id: oid(req.params.id) });
  if (!p) throw httpError(404, 'El préstamo ya no existe');
  if (p.fechaDevolucion === null) await col('libros').updateOne({ _id: p.libroId }, { $set: { disponible: true } });
  await col('prestamos').deleteOne({ _id: p._id });
  return { ok: true };
}));

app.use(express.static('dist'));
app.use((e, _req, res, _next) =>
  res.status(e.status || 500).json({ error: e.status ? e.message : `Error del servidor: ${e.message}` }));

await client.connect();
app.listen(process.env.PORT || 4000, () => console.log('API lista en el puerto', process.env.PORT || 4000));

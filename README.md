# Biblioteca — sistema de gestión bibliotecaria

Aplicación web para que el bibliotecario administre el acervo, los empleados y los préstamos de una biblioteca. Usa **React** en el frontend, **Express** como API intermediaria y **MongoDB Atlas** como base de datos en la nube.

## Qué resuelve

Reemplaza el control manual o en hojas de cálculo del catálogo y los préstamos, evitando libros duplicados, desconocimiento de la disponibilidad real y falta de registro de quién tiene cada libro y cuándo debe devolverlo.

## Funciones principales

### Catálogo de libros
- Registrar, editar y eliminar libros (título, autor, editorial, año, categoría).
- Buscar por título, autor o editorial; filtrar por categoría y por "solo en estante".
- Cada libro muestra su estado: **En estante** o **Prestado**.
- No se puede eliminar un libro que está prestado.

### Préstamos
- Botón "Prestar" desde el catálogo: marca el libro como no disponible y registra quién lo recibió, quién lo autorizó y la fecha.
- "Registrar devolución": guarda la fecha de devolución y regresa el libro al estante.
- Filtro para ver solo los préstamos que siguen sin devolver.
- Un libro no puede prestarse dos veces a la vez.

### Empleados
- Registrar empleados con nombre y permiso de eliminar registros (`puedeEliminar`).
- No se puede eliminar a un empleado que ya autorizó préstamos.
- El permiso de eliminar se valida en el servidor, no solo en la pantalla, así que no se puede evadir desde el navegador.

### Inicio de sesión
- Cada empleado entra con usuario y contraseña.
- Las contraseñas se guardan como hash con **bcrypt**; el servidor nunca almacena ni puede recuperar la contraseña real, solo compara.
- La sesión se mantiene con un token (JWT) válido por 8 horas; todas las rutas de la API lo exigen, excepto el login.

## Estructura de datos (MongoDB — base `BibliotecaBD`)

### Colección `libros`
| Campo | Tipo | Descripción |
|---|---|---|
| `_id` | ObjectId | Identificador único |
| `titulo` | String | Título del libro |
| `autor` | String | Autor |
| `editorial` | String | Editorial |
| `anio` | Int32 | Año de publicación |
| `categoria` | String | Categoría o género |
| `disponible` | Boolean | `true` si está en estante |

### Colección `usuarios` (empleados)
| Campo | Tipo | Descripción |
|---|---|---|
| `_id` | ObjectId | Identificador único |
| `nombre` | String | Nombre del empleado |
| `usuario` | String | Nombre de usuario para iniciar sesión |
| `contrasena` | String | Hash bcrypt de la contraseña |
| `permisos.puedeEliminar` | Boolean | Si puede eliminar registros |

### Colección `prestamos`
| Campo | Tipo | Descripción |
|---|---|---|
| `_id` | ObjectId | Identificador único |
| `libroId` | ObjectId | Referencia al libro prestado |
| `idSolicitante` | String | Identificación de quien recibe el libro |
| `idEmpleado` | ObjectId | Referencia al empleado que autorizó el préstamo |
| `fechaPrestamo` | Date | Fecha de entrega |
| `fechaDevolucion` | Date \| null | Fecha de devolución (`null` si sigue prestado) |

**Relaciones:** `prestamos.libroId → libros._id`, `prestamos.idEmpleado → usuarios._id`. El estado `disponible` de un libro se deriva de si su préstamo activo sigue con `fechaDevolucion: null`.

## Arquitectura técnica

```
Navegador (React, Vite)
      │  fetch /api/...  (con token en el header Authorization)
      ▼
Servidor Express (server/index.js)
      │  driver oficial de MongoDB
      ▼
MongoDB Atlas — base BibliotecaBD
```

React nunca se conecta directo a MongoDB: toda la comunicación pasa por la API de Express, que es la única que conoce la cadena de conexión y la contraseña de la base. Esto evita exponer credenciales en el navegador.

**Archivos clave:**
- `server/index.js` — API REST (libros, usuarios, préstamos, login) y validación de permisos.
- `src/App.jsx` — vistas de catálogo, préstamos y empleados.
- `src/Login.jsx` — pantalla de inicio de sesión.
- `src/api.js` — llamadas `fetch` con el token adjunto.
- `src/Peces.jsx` / `src/styles.css` — identidad visual.
- `.env` — `MONGODB_URI`, `DB_NAME`, `JWT_SECRET` (no se sube a control de versiones).

## Identidad visual

Estilo de biblioteca clásica y cafetalera: fondo de madera con veta y grano, cabecera de vidrio ahumado, navegación en baldosas planas estilo Metro, y fichas de papel envejecido con mancha de café. Tipografías: **EngraversMT** en títulos, **Times New Roman** en texto corrido, **Arial Narrow** en tablas y etiquetas, **Helvetica/Arial** en campos de formulario. Seis peces gyotaku nadan de un lado a otro de la pantalla, mezclados con el fondo.

## Cómo correrla

1. `npm install`
2. Copiar `.env.example` como `.env` y completar `MONGODB_URI` (cadena de tu clúster de Atlas), `DB_NAME` y `JWT_SECRET` (generado con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. En Atlas, permitir la IP propia en *Network Access*.
4. Terminal 1: `npm run server` (API en `http://localhost:4000`).
5. Terminal 2: `npm run dev` (app en `http://localhost:5173`).
6. Iniciar sesión con el usuario y contraseña de un empleado ya registrado en la colección `usuarios`.
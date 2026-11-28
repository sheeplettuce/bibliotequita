export async function api(ruta, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const r = await fetch(`/api${ruta}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const datos = await r.json().catch(() => ({}));
  if (r.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('sesion');
    window.location.reload();
  }
  if (!r.ok) throw new Error(datos.error || 'No se pudo completar la operación');
  return datos;
}
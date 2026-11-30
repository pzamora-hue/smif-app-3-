const selClase = document.getElementById('clase');
const thead = document.getElementById('thead');
const tbody = document.getElementById('tbody');
const message = document.getElementById('message');
let datos = null;
const celdasPromedio = {};

function msg(texto, tipo) {
  message.textContent = texto || '';
  const clase = { error: 'danger', success: 'success' }[tipo] || 'secondary';
  message.className = texto ? `alert alert-${clase} mt-3 mb-0` : 'd-none';
}
function manejarAcceso(res) {
  if (res.status === 401) { window.location.href = 'login.html'; return true; }
  if (res.status === 403) { window.location.href = 'panel.html'; return true; }
  return false;
}
const th = (texto, sub) => {
  const e = document.createElement('th'); e.textContent = texto;
  if (sub) { const s = document.createElement('small'); s.className = 'd-block text-muted fw-normal'; s.textContent = sub; e.appendChild(s); }
  return e;
};

// Promedio sobre 20: pruebas (puntaje/máximo*20) y tareas ya calificadas
function promedioDe(alumnoId) {
  const notas = [];
  datos.pruebas.forEach((p) => {
    const r = datos.resultados.find((x) => x.prueba_id === p.id && x.alumno_id === alumnoId);
    if (r && p.puntaje_maximo > 0) notas.push((r.puntaje / p.puntaje_maximo) * 20);
  });
  datos.entregas.forEach((e) => { if (e.alumno_id === alumnoId && e.nota !== null) notas.push(e.nota); });
  return notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
}
function pintarPromedio(alumnoId) {
  const p = promedioDe(alumnoId);
  celdasPromedio[alumnoId].textContent = p === null ? '—' : p.toFixed(2);
}

function celdaPrueba(p, alumno) {
  const td = document.createElement('td');
  const r = datos.resultados.find((x) => x.prueba_id === p.id && x.alumno_id === alumno.id);
  td.textContent = r ? `${r.puntaje} / ${p.puntaje_maximo}` : '—';
  if (!r) td.className = 'text-muted';
  return td;
}

function celdaTarea(t, alumno) {
  const td = document.createElement('td');
  const e = datos.entregas.find((x) => x.tarea_id === t.id && x.alumno_id === alumno.id);
  if (!e) { td.textContent = 'Pendiente'; td.className = 'text-muted'; return td; }

  if (e.archivo_nombre) {
    const a = document.createElement('a'); a.className = 'small d-block text-truncate'; a.style.maxWidth = '180px';
    a.href = `${CONFIG.API_URL}/api/tareas/${encodeURIComponent(t.id)}/entrega/${encodeURIComponent(alumno.id)}/archivo`;
    a.textContent = `📎 ${e.archivo_nombre}`; a.title = e.archivo_nombre;
    td.appendChild(a);
  } else {
    const s = document.createElement('small'); s.className = 'd-block text-muted'; s.textContent = 'Marcada hecha (sin archivo)';
    td.appendChild(s);
  }
  const input = document.createElement('input');
  input.type = 'number'; input.min = 0; input.max = 20; input.step = 0.25;
  input.className = 'form-control form-control-sm mt-1'; input.style.width = '90px';
  input.placeholder = '0-20'; input.title = 'Nota de 0 a 20';
  if (e.nota !== null) input.value = e.nota;
  input.addEventListener('change', async () => {
    input.classList.remove('is-valid', 'is-invalid');
    const valor = input.value === '' ? null : Number(input.value);
    if (valor !== null && (!Number.isFinite(valor) || valor < 0 || valor > 20)) {
      input.classList.add('is-invalid'); return msg('La nota debe estar entre 0 y 20', 'error');
    }
    input.disabled = true;
    const res = await api.calificarTarea(t.id, alumno.id, valor);
    input.disabled = false;
    if (manejarAcceso(res)) return;
    if (!res.ok) { input.classList.add('is-invalid'); return msg(res.data.message || 'No se pudo guardar la nota', 'error'); }
    msg('');
    e.nota = res.data.data.nota;
    input.classList.add('is-valid');
    pintarPromedio(alumno.id);
  });
  td.appendChild(input);
  return td;
}

function pintarTabla() {
  thead.replaceChildren(); tbody.replaceChildren();
  const trh = document.createElement('tr');
  trh.appendChild(th('Alumno'));
  datos.pruebas.forEach((p) => trh.appendChild(th(p.titulo, 'Prueba')));
  datos.tareas.forEach((t) => trh.appendChild(th(t.titulo, 'Tarea (/20)')));
  trh.appendChild(th('Promedio', 'sobre 20'));
  thead.appendChild(trh);

  if (datos.alumnos.length === 0) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.colSpan = trh.children.length; td.textContent = 'Esta clase no tiene alumnos.'; tr.appendChild(td); tbody.appendChild(tr);
    return;
  }
  datos.alumnos.forEach((a) => {
    const tr = document.createElement('tr');
    const nombre = document.createElement('td'); nombre.textContent = `${a.apellidos}, ${a.nombre}`; nombre.className = 'text-nowrap';
    tr.appendChild(nombre);
    datos.pruebas.forEach((p) => tr.appendChild(celdaPrueba(p, a)));
    datos.tareas.forEach((t) => tr.appendChild(celdaTarea(t, a)));
    const prom = document.createElement('td'); prom.className = 'fw-bold'; celdasPromedio[a.id] = prom;
    tr.appendChild(prom); pintarPromedio(a.id);
    tbody.appendChild(tr);
  });
  if (datos.pruebas.length === 0 && datos.tareas.length === 0) {
    msg('Esta clase aún no tiene pruebas publicadas ni tareas.', 'info');
  }
}

async function cargarNotas() {
  msg('');
  if (!selClase.value) return;
  const res = await api.notasDeClase(selClase.value);
  if (manejarAcceso(res)) return;
  if (!res.ok) return msg(res.data.message || 'No se pudieron cargar las notas', 'error');
  datos = res.data.data;
  pintarTabla();
}

async function cargarClases() {
  const res = await api.listarClases();
  if (manejarAcceso(res)) return;
  const clases = res.ok ? res.data.data : [];
  selClase.replaceChildren();
  if (clases.length === 0) { msg('Aún no tienes clases creadas.', 'info'); return; }
  clases.forEach((c) => {
    const o = document.createElement('option'); o.value = c.id; o.textContent = `${c.nombre} (${textoHorario(c)})`;
    selClase.appendChild(o);
  });
  await cargarNotas();
}

selClase.addEventListener('change', cargarNotas);
document.getElementById('logoutButton').addEventListener('click', async () => { await api.logout(); window.location.href = 'login.html'; });
cargarClases();

const message = document.getElementById('message');
const ROL_PAGINA = document.body.dataset.rol;
const PANEL_POR_ROL = { alumno: 'alumno.html', docente: 'docente.html', secretaria: 'secretaria.html' };

const SECCIONES = {
  alumno: [
    { nombre: 'Pruebas', href: 'pruebas.html', detalle: 'Rendir pruebas' },
    { nombre: 'Mis notas', href: 'notas.html', detalle: 'Pruebas y tareas' },
    { nombre: 'Ubicación' }
  ],
  docente: [
    { nombre: 'Pruebas', href: 'docente-pruebas.html', detalle: 'Crear y publicar' },
    { nombre: 'Registro de notas', href: 'registro-notas.html', detalle: 'Pruebas y tareas' },
    { nombre: 'Ubicación' }
  ]
};
const ETIQUETAS = {
  clases: 'Clases', cursos: 'Cursos', estudiantes: 'Estudiantes registrados',
  alumnos: 'Cuentas de estudiantes', tareas_pendientes: 'Tareas pendientes'
};
const MAX_ARCHIVO = 5 * 1024 * 1024;
const EXT_ARCHIVO = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'png', 'jpg', 'jpeg', 'zip'];

const celda = (valor) => { const td = document.createElement('td'); td.textContent = String(valor ?? ''); return td; };
function filaVacia(tbody, columnas, texto) {
  const tr = document.createElement('tr'); const td = document.createElement('td');
  td.colSpan = columnas; td.textContent = texto; tr.appendChild(td); tbody.appendChild(tr);
}

async function cargarPanel() {
  const res = await api.perfil();
  if (res.status === 401) { window.location.replace('login.html'); return false; }
  if (!res.ok) { message.textContent = res.data.message; message.className = 'alert alert-danger'; return false; }

  const u = res.data.data;
  if (u.rol !== ROL_PAGINA) { window.location.replace(PANEL_POR_ROL[u.rol] || 'login.html'); return false; }

  document.getElementById('saludo').textContent = `Bienvenido, ${u.nombre}`;
  const badge = document.getElementById('rolBadge');
  badge.textContent = u.rol === 'docente' ? 'profesor' : 'estudiante';
  badge.classList.replace('text-bg-secondary', u.rol === 'docente' ? 'text-bg-warning' : 'text-bg-primary');

  const set = (id, v) => { document.getElementById(id).textContent = v || '—'; };
  set('dDni', u.dni); set('dEmail', u.email); set('dCelular', u.celular);
  set('dNombre', [u.nombre, u.apellidos].filter(Boolean).join(' '));
  if (u.rol === 'alumno') { set('dCiclo', u.ciclo); set('dModalidad', u.modalidad); }
  else { set('dEspecialidad', u.especialidad); }

  const grid = document.getElementById('secciones');
  (SECCIONES[u.rol] || []).forEach((s) => {
    const col = document.createElement('div'); col.className = 'col-6 col-md-4';
    const card = document.createElement(s.href ? 'a' : 'div');
    card.className = 'card h-100 shadow-sm text-center' + (s.href ? ' text-decoration-none' : '');
    if (s.href) card.href = s.href;
    const body = document.createElement('div'); body.className = 'card-body py-4';
    const h = document.createElement('h3'); h.className = 'h6 fw-bold mb-1'; h.textContent = s.nombre;
    const sm = document.createElement('small'); sm.className = 'text-muted'; sm.textContent = s.detalle || 'Próximamente';
    body.append(h, sm); card.appendChild(body); col.appendChild(card); grid.appendChild(col);
  });
  return true;
}

async function cargarResumen() {
  const res = await api.resumen();
  const cont = document.getElementById('resumen');
  if (!res.ok || !cont) return;
  cont.replaceChildren();
  Object.entries(res.data.data).forEach(([clave, valor]) => {
    const col = document.createElement('div'); col.className = 'col-6 col-md-3';
    const card = document.createElement('div'); card.className = 'card shadow-sm text-center h-100';
    const body = document.createElement('div'); body.className = 'card-body';
    const n = document.createElement('div'); n.className = 'stat'; n.textContent = String(valor);
    const t = document.createElement('small'); t.className = 'text-muted'; t.textContent = ETIQUETAS[clave] || clave;
    body.append(n, t); card.appendChild(body); col.appendChild(card); cont.appendChild(col);
  });
}

async function cargarCursosAlumno() {
  const tbody = document.getElementById('tablaCursosAlumno');
  if (!tbody) return;
  const res = await api.listarCursos();
  tbody.replaceChildren();
  const filas = res.ok ? res.data.data : [];
  if (filas.length === 0) return filaVacia(tbody, 2, res.ok ? 'Aún no hay cursos registrados.' : 'No se pudieron cargar los cursos.');
  filas.forEach((c) => {
    const tr = document.createElement('tr');
    tr.append(celda(c.codigo), celda(c.nombre));
    tbody.appendChild(tr);
  });
}

async function cargarClasesDocente() {
  const tbody = document.getElementById('tablaClasesDocente');
  if (!tbody) return;
  const res = await api.listarClases();
  tbody.replaceChildren();
  const filas = res.ok ? res.data.data : [];
  if (filas.length === 0) return filaVacia(tbody, 4, 'Aún no has creado clases.');
  filas.forEach((c) => {
    const tr = document.createElement('tr');
    tr.append(celda(c.nombre), celda(textoHorario(c)), celda(c.total_alumnos), celda(c.total_tareas));
    tbody.appendChild(tr);
  });
}

async function cargarClasesAlumno() {
  const tbody = document.getElementById('tablaClasesAlumno');
  if (!tbody) return;
  const res = await api.listarClases();
  tbody.replaceChildren();
  const filas = res.ok ? res.data.data : [];
  if (filas.length === 0) return filaVacia(tbody, 3, 'Todavía no estás inscrito en ninguna clase.');
  filas.forEach((c) => {
    const tr = document.createElement('tr');
    tr.append(celda(textoHorario(c)), celda(c.nombre), celda(c.docente));
    tbody.appendChild(tr);
  });
}

async function subirEntrega(tareaId, archivo) {
  try {
    const r = await fetch(`${CONFIG.API_URL}/api/tareas/${encodeURIComponent(tareaId)}/entrega`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(archivo.name) },
      body: archivo
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch (e) {
    return { ok: false, status: 0, data: { message: 'No se pudo conectar con el servidor' } };
  }
}

function itemTarea(t) {
  const item = document.createElement('div');
  item.className = 'list-group-item d-flex flex-wrap justify-content-between align-items-start gap-3';

  const info = document.createElement('div');
  const titulo = document.createElement('div'); titulo.className = 'fw-bold'; titulo.textContent = t.titulo;
  const meta = document.createElement('small'); meta.className = 'text-muted d-block';
  meta.textContent = `${t.clase}${t.fecha_limite ? ' · Entrega: ' + t.fecha_limite : ''}`;
  info.append(titulo, meta);
  if (t.descripcion) { const d = document.createElement('div'); d.className = 'small'; d.textContent = t.descripcion; info.appendChild(d); }
  if (t.archivo_nombre) {
    const a = document.createElement('a'); a.className = 'small d-block';
    a.href = `${CONFIG.API_URL}/api/tareas/${encodeURIComponent(t.id)}/mi-archivo`;
    a.textContent = `📎 ${t.archivo_nombre}`;
    info.appendChild(a);
  }
  item.appendChild(info);

  const acc = document.createElement('div'); acc.className = 'd-flex flex-column align-items-end gap-2';
  const calificada = t.nota !== null && t.nota !== undefined;
  if (calificada) {
    const b = document.createElement('span'); b.className = 'badge text-bg-success';
    b.textContent = `Nota: ${Number(t.nota).toFixed(2)} / 20`; acc.appendChild(b);
  } else if (t.hecha) {
    const b = document.createElement('span'); b.className = 'badge text-bg-primary';
    b.textContent = t.archivo_nombre ? 'Entregada ✔' : 'Hecha ✔'; acc.appendChild(b);
  }

  if (!calificada) {
    const grupo = document.createElement('div'); grupo.className = 'input-group input-group-sm';
    const input = document.createElement('input');
    input.type = 'file'; input.className = 'form-control';
    input.accept = EXT_ARCHIVO.map((e) => '.' + e).join(',');
    const enviar = document.createElement('button');
    enviar.className = 'btn btn-smif-azul text-nowrap';
    enviar.textContent = t.archivo_nombre ? 'Reemplazar archivo' : 'Enviar archivo';
    enviar.addEventListener('click', async () => {
      const f = input.files[0];
      if (!f) return alert('Elige un archivo primero');
      if (f.size > MAX_ARCHIVO) return alert('El archivo supera el límite de 5 MB');
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!EXT_ARCHIVO.includes(ext)) return alert('Tipo de archivo no permitido. Usa: ' + EXT_ARCHIVO.join(', '));
      enviar.disabled = true;
      const r = await subirEntrega(t.id, f);
      if (r.status === 401) { window.location.replace('login.html'); return; }
      if (!r.ok) { alert(r.data.message || 'No se pudo enviar el archivo'); enviar.disabled = false; return; }
      await cargarTareasAlumno(); await cargarResumen();
    });
    grupo.append(input, enviar);
    acc.appendChild(grupo);

    if (!t.hecha) {
      const b = document.createElement('button'); b.className = 'btn btn-sm btn-outline-secondary text-nowrap';
      b.textContent = 'Marcar como hecha (sin archivo)';
      b.addEventListener('click', async () => {
        b.disabled = true;
        const r = await api.marcarTareaHecha(t.id);
        if (!r.ok) { alert(r.data.message || 'No se pudo marcar la tarea'); b.disabled = false; return; }
        await cargarTareasAlumno(); await cargarResumen();
      });
      acc.appendChild(b);
    }
  }
  item.appendChild(acc);
  return item;
}

async function cargarTareasAlumno() {
  const cont = document.getElementById('listaTareas');
  if (!cont) return;
  const res = await api.misTareas();
  cont.replaceChildren();
  const tareas = res.ok ? res.data.data : [];
  if (tareas.length === 0) { cont.textContent = 'No tienes tareas asignadas.'; return; }
  tareas.forEach((t) => cont.appendChild(itemTarea(t)));
}

document.getElementById('logoutButton').addEventListener('click', async () => {
  await api.logout();
  window.location.href = 'login.html';
});

cargarPanel().then((ok) => {
  if (!ok) return;
  cargarResumen(); cargarCursosAlumno(); cargarClasesDocente(); cargarClasesAlumno(); cargarTareasAlumno();
});

const tablaPruebas = document.getElementById('tablaPruebas');
const tablaTareas = document.getElementById('tablaTareas');
const message = document.getElementById('message');

function msg(texto, tipo) {
  message.textContent = texto || '';
  const clase = { error: 'danger', success: 'success' }[tipo] || 'secondary';
  message.className = texto ? `alert alert-${clase} mt-3 mb-0` : 'd-none';
}
const celdaTxt = (v) => { const td = document.createElement('td'); td.textContent = String(v ?? ''); return td; };
function filaMensaje(tbody, cols, texto) {
  const tr = document.createElement('tr'); const td = document.createElement('td');
  td.colSpan = cols; td.textContent = texto; tr.appendChild(td); tbody.appendChild(tr);
}
const sobre20 = (puntaje, max) => (max > 0 ? (puntaje / max) * 20 : null);

async function cargar() {
  const res = await api.misNotas();
  if (res.status === 401) { window.location.href = 'login.html'; return; }
  if (res.status === 403) { window.location.href = 'panel.html'; return; }
  tablaPruebas.replaceChildren(); tablaTareas.replaceChildren();
  if (!res.ok) { msg(res.data.message || 'No se pudieron cargar tus notas', 'error'); return; }
  const { pruebas, tareas } = res.data.data;
  const notas = [];

  if (pruebas.length === 0) filaMensaje(tablaPruebas, 5, 'Todavía no has rendido pruebas.');
  pruebas.forEach((p) => {
    const n = sobre20(p.puntaje, p.puntaje_maximo);
    if (n !== null) notas.push(n);
    const tr = document.createElement('tr');
    tr.append(celdaTxt(p.titulo), celdaTxt(p.clase), celdaTxt(`${p.puntaje} / ${p.puntaje_maximo}`),
      celdaTxt(n === null ? '—' : n.toFixed(2)), celdaTxt(new Date(p.rendida_en).toLocaleString()));
    tablaPruebas.appendChild(tr);
  });

  let calificadas = 0;
  if (tareas.length === 0) filaMensaje(tablaTareas, 4, 'No tienes tareas asignadas.');
  tareas.forEach((t) => {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    const b = document.createElement('span');
    if (t.nota !== null) { b.className = 'badge text-bg-success'; b.textContent = 'Calificada'; }
    else if (t.hecha) { b.className = 'badge text-bg-primary'; b.textContent = t.archivo_nombre ? 'Entregada' : 'Hecha'; }
    else { b.className = 'badge text-bg-secondary'; b.textContent = 'Pendiente'; }
    td.appendChild(b);
    if (t.nota !== null) { notas.push(t.nota); calificadas += 1; }
    tr.append(celdaTxt(t.titulo), celdaTxt(t.clase), td, celdaTxt(t.nota === null ? '—' : t.nota.toFixed(2)));
    tablaTareas.appendChild(tr);
  });

  document.getElementById('nPruebas').textContent = String(pruebas.length);
  document.getElementById('nTareas').textContent = String(calificadas);
  document.getElementById('promedio').textContent =
    notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(2) : '—';
}

document.getElementById('logoutButton').addEventListener('click', async () => { await api.logout(); window.location.href = 'login.html'; });
cargar();

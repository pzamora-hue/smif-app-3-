const form = document.getElementById('formPrueba');
const selClase = document.getElementById('clase');
const contPreguntas = document.getElementById('preguntas');
const tabla = document.getElementById('tablaPruebas');
const message = document.getElementById('message');
const btnGuardar = document.getElementById('btnGuardar');
let contadorGrupos = 0;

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
function boton(texto, clase, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = `btn btn-sm ${clase}`; b.textContent = texto; b.addEventListener('click', fn);
  return b;
}
// Crea un elemento: props como propiedades (o atributos si no existen como propiedad)
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') e.className = v; else if (k in e) e[k] = v; else e.setAttribute(k, v);
  });
  hijos.flat().forEach((h) => e.append(h));
  return e;
}

// ----- constructor de preguntas -----
function renumerar() {
  contPreguntas.querySelectorAll('.titulo-pregunta').forEach((t, i) => { t.textContent = `Pregunta ${i + 1}`; });
}

function agregarPregunta() {
  const grupo = `correcta-${++contadorGrupos}`;
  const lista = el('div', { class: 'opciones' });

  const agregarOpcion = () => {
    if (lista.children.length >= 10) return msg('Máximo 10 opciones por pregunta', 'error');
    const radio = el('input', { type: 'radio', name: grupo, class: 'form-check-input mt-0', title: 'Respuesta correcta' });
    const texto = el('input', { class: 'form-control opcion-texto', maxlength: 200, placeholder: 'Texto de la opción' });
    const fila = el('div', { class: 'input-group input-group-sm mb-1' },
      el('div', { class: 'input-group-text' }, radio), texto,
      boton('✕', 'btn-outline-danger', () => {
        if (lista.children.length <= 2) return msg('Cada pregunta necesita al menos 2 opciones', 'error');
        fila.remove();
      }));
    lista.appendChild(fila);
  };

  const card = el('div', { class: 'border rounded p-3 mb-3 pregunta bg-white' },
    el('div', { class: 'd-flex justify-content-between align-items-center mb-2' },
      el('strong', { class: 'titulo-pregunta' }),
      boton('Quitar pregunta', 'btn-outline-danger', () => { card.remove(); renumerar(); })),
    el('textarea', { class: 'form-control mb-2 enunciado', rows: 2, maxlength: 500, placeholder: 'Enunciado' }),
    lista,
    el('div', { class: 'd-flex align-items-center gap-3 mt-2' },
      boton('+ Opción', 'btn-outline-secondary', agregarOpcion),
      el('label', { class: 'small text-muted mb-0' }, 'Puntaje: '),
      el('input', { type: 'number', class: 'form-control form-control-sm puntaje', min: 0.5, max: 100, step: 0.5, value: 1, style: 'width:90px' })));
  agregarOpcion(); agregarOpcion(); agregarOpcion(); agregarOpcion();
  contPreguntas.appendChild(card);
  renumerar();
}

function leerPreguntas() {
  const salida = [];
  for (const [i, card] of [...contPreguntas.querySelectorAll('.pregunta')].entries()) {
    const filas = [...card.querySelectorAll('.opciones > div')];
    const p = {
      enunciado: card.querySelector('.enunciado').value.trim(),
      opciones: filas.map((f) => f.querySelector('.opcion-texto').value.trim()),
      respuesta_correcta: filas.findIndex((f) => f.querySelector('input[type=radio]').checked),
      puntaje: Number(card.querySelector('.puntaje').value)
    };
    if (!p.enunciado) throw new Error(`Pregunta ${i + 1}: escribe el enunciado`);
    if (p.opciones.some((o) => !o)) throw new Error(`Pregunta ${i + 1}: completa todas las opciones (o quita las que sobran)`);
    if (p.respuesta_correcta < 0) throw new Error(`Pregunta ${i + 1}: marca cuál es la respuesta correcta`);
    if (!(p.puntaje > 0)) throw new Error(`Pregunta ${i + 1}: el puntaje debe ser mayor que 0`);
    salida.push(p);
  }
  if (salida.length === 0) throw new Error('Agrega al menos una pregunta');
  return salida;
}

// ----- clases -----
async function cargarClases() {
  const res = await api.listarClases();
  if (manejarAcceso(res)) return;
  selClase.replaceChildren();
  const clases = res.ok ? res.data.data : [];
  if (clases.length === 0) {
    selClase.appendChild(el('option', { value: '', textContent: 'Primero crea una clase' }));
    btnGuardar.disabled = true;
    return msg('Aún no tienes clases. Crea una en "Mis clases" para poder asignarle pruebas.', 'error');
  }
  clases.forEach((c) => selClase.appendChild(el('option', { value: c.id, textContent: `${c.nombre} (${textoHorario(c)})` })));
}

// ----- lista de pruebas -----
function filaPrueba(p) {
  const tr = document.createElement('tr');
  [p.titulo, p.clase].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
  const est = document.createElement('td');
  est.appendChild(el('span', { class: `badge text-bg-${p.estado === 'publicada' ? 'success' : 'secondary'}`, textContent: p.estado }));
  tr.appendChild(est);
  [p.total_preguntas, p.total_rendidas].forEach((v) => { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
  const acc = document.createElement('td'); acc.className = 'text-nowrap';
  if (p.estado === 'borrador') acc.append(boton('Publicar', 'btn-outline-success me-2', () => publicar(p.id)));
  acc.append(boton('Resultados', 'btn-outline-primary', () => alternarResultados(p, tr)));
  tr.appendChild(acc);
  return tr;
}

async function cargarPruebas() {
  const res = await api.misPruebas();
  if (manejarAcceso(res)) return;
  tabla.replaceChildren();
  if (!res.ok) return msg(res.data.message || 'No se pudieron cargar las pruebas', 'error');
  if (res.data.data.length === 0) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.colSpan = 6; td.textContent = 'Todavía no has creado pruebas.'; tr.appendChild(td); tabla.appendChild(tr); return;
  }
  res.data.data.forEach((p) => tabla.appendChild(filaPrueba(p)));
}

async function publicar(id) {
  if (!confirm('Al publicarla, los alumnos de la clase podrán rendirla y ya no podrás cambiarla. ¿Publicar?')) return;
  const res = await api.publicarPrueba(id);
  if (manejarAcceso(res)) return;
  if (!res.ok) return msg(res.data.message, 'error');
  msg(res.data.message, 'success'); await cargarPruebas();
}

async function alternarResultados(p, tr) {
  const sig = tr.nextElementSibling;
  if (sig && sig.dataset.resultadosDe === String(p.id)) { sig.remove(); return; }
  const res = await api.resultadosPrueba(p.id);
  if (manejarAcceso(res)) return;
  if (!res.ok) return msg(res.data.message || 'No se pudieron obtener los resultados', 'error');
  const fila = document.createElement('tr'); fila.dataset.resultadosDe = String(p.id);
  const td = document.createElement('td'); td.colSpan = 6; td.className = 'bg-light';
  if (res.data.data.length === 0) td.textContent = 'Nadie ha rendido esta prueba todavía.';
  res.data.data.forEach((r) => {
    const div = document.createElement('div');
    div.textContent = `${r.apellidos}, ${r.nombre} — ${r.puntaje} / ${r.puntaje_maximo} (${(r.puntaje / r.puntaje_maximo * 20).toFixed(2)} sobre 20)`;
    td.appendChild(div);
  });
  fila.appendChild(td); tr.after(fila);
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  let preguntas;
  try { preguntas = leerPreguntas(); } catch (e) { return msg(e.message, 'error'); }
  const titulo = document.getElementById('titulo').value.trim();
  if (!selClase.value) return msg('Elige una clase', 'error');
  if (!titulo) return msg('El título es obligatorio', 'error');
  const datos = {
    clase_id: Number(selClase.value), titulo, preguntas,
    fecha: document.getElementById('fecha').value || undefined,
    duracion_min: Number(document.getElementById('duracion').value) || undefined
  };
  btnGuardar.disabled = true;
  const res = await api.crearPrueba(datos);
  btnGuardar.disabled = false;
  if (manejarAcceso(res)) return;
  if (!res.ok) return msg(res.data.message || 'No se pudo guardar la prueba', 'error');
  msg(`${res.data.message}. Publícala cuando esté lista.`, 'success');
  form.reset(); contPreguntas.replaceChildren(); agregarPregunta();
  await cargarPruebas();
});

document.getElementById('btnAgregar').addEventListener('click', agregarPregunta);
document.getElementById('btnActualizar').addEventListener('click', cargarPruebas);
document.getElementById('logoutButton').addEventListener('click', async () => { await api.logout(); window.location.href = 'login.html'; });
agregarPregunta();
cargarClases();
cargarPruebas();

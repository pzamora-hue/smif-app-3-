const lista = document.getElementById('listaPruebas');
const cardLista = document.getElementById('cardLista');
const panel = document.getElementById('panelPrueba');
const contPreguntas = document.getElementById('preguntas');
const reloj = document.getElementById('reloj');
const btnEnviar = document.getElementById('btnEnviar');
const message = document.getElementById('message');
let pruebaActual = null;
let temporizador = null;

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

function itemPrueba(p) {
  const item = document.createElement('div');
  item.className = 'list-group-item d-flex justify-content-between align-items-center gap-3 flex-wrap';
  const info = document.createElement('div');
  const t = document.createElement('div'); t.className = 'fw-bold'; t.textContent = p.titulo;
  const meta = document.createElement('small'); meta.className = 'text-muted';
  meta.textContent = `${p.clase} · ${p.fecha || 'sin fecha'} · ${p.duracion_min ? p.duracion_min + ' min' : 'sin límite de tiempo'} · ${p.puntaje_maximo} pts`;
  info.append(t, meta);
  item.appendChild(info);
  if (p.rendida) {
    const b = document.createElement('span'); b.className = 'badge text-bg-success'; b.textContent = 'Rendida ✔';
    item.appendChild(b);
  } else {
    const b = document.createElement('button'); b.className = 'btn btn-sm btn-smif-azul'; b.textContent = 'Rendir';
    b.addEventListener('click', () => abrir(p.id));
    item.appendChild(b);
  }
  return item;
}

async function cargarLista() {
  const res = await api.pruebasDisponibles();
  if (manejarAcceso(res)) return;
  lista.replaceChildren();
  if (!res.ok) { lista.textContent = 'No se pudieron cargar las pruebas.'; return msg(res.data.message, 'error'); }
  if (res.data.data.length === 0) { lista.textContent = 'No hay pruebas publicadas por ahora.'; return; }
  res.data.data.forEach((p) => lista.appendChild(itemPrueba(p)));
}

function pintarPreguntas(p) {
  contPreguntas.replaceChildren();
  p.preguntas.forEach((q, i) => {
    const card = document.createElement('div'); card.className = 'border rounded p-3 mb-3 bg-white';
    const enun = document.createElement('div'); enun.className = 'fw-bold mb-2';
    enun.textContent = `${i + 1}. ${q.enunciado}`;
    const pts = document.createElement('small'); pts.className = 'text-muted fw-normal ms-2'; pts.textContent = `(${q.puntaje} pts)`;
    enun.appendChild(pts); card.appendChild(enun);
    q.opciones.forEach((op, j) => {
      const div = document.createElement('div'); div.className = 'form-check';
      const r = document.createElement('input'); r.type = 'radio'; r.className = 'form-check-input';
      r.name = `q-${q.id}`; r.value = String(j); r.id = `q-${q.id}-${j}`;
      const l = document.createElement('label'); l.className = 'form-check-label'; l.htmlFor = r.id; l.textContent = op;
      div.append(r, l); card.appendChild(div);
    });
    contPreguntas.appendChild(card);
  });
}

function iniciarReloj(minutos) {
  clearInterval(temporizador);
  if (!minutos) { reloj.classList.add('hidden'); return; }
  reloj.classList.remove('hidden');
  let seg = minutos * 60;
  const pintar = () => { reloj.textContent = `⏱ ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`; };
  pintar();
  temporizador = setInterval(() => { seg -= 1; pintar(); if (seg <= 0) enviar(true); }, 1000);
}

async function abrir(id) {
  msg('');
  const res = await api.obtenerPrueba(id);
  if (manejarAcceso(res)) return;
  if (!res.ok) return msg(res.data.message || 'No se pudo abrir la prueba', 'error');
  pruebaActual = res.data.data;
  document.getElementById('tituloPrueba').textContent = pruebaActual.titulo;
  document.getElementById('metaPrueba').textContent =
    `${pruebaActual.preguntas.length} pregunta(s) · ${pruebaActual.puntaje_maximo} pts · solo puedes rendirla una vez`;
  pintarPreguntas(pruebaActual);
  cardLista.classList.add('hidden'); panel.classList.remove('hidden');
  iniciarReloj(pruebaActual.duracion_min);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cerrar() {
  clearInterval(temporizador);
  pruebaActual = null;
  panel.classList.add('hidden'); cardLista.classList.remove('hidden');
}

async function enviar(automatico = false) {
  if (!pruebaActual) return;
  const respuestas = {};
  pruebaActual.preguntas.forEach((q) => {
    const sel = panel.querySelector(`input[name="q-${q.id}"]:checked`);
    if (sel) respuestas[q.id] = Number(sel.value);
  });
  const sinResponder = pruebaActual.preguntas.length - Object.keys(respuestas).length;
  if (!automatico && sinResponder > 0 &&
      !confirm(`Te faltan ${sinResponder} pregunta(s) sin responder. ¿Enviar de todas formas?`)) return;

  clearInterval(temporizador);
  btnEnviar.disabled = true;
  const res = await api.rendirPrueba(pruebaActual.id, respuestas);
  btnEnviar.disabled = false;
  if (manejarAcceso(res)) return;
  if (!res.ok) {
    msg(res.data.message || 'No se pudo enviar la prueba', 'error');
    if (res.status === 409 || res.status === 404) { cerrar(); await cargarLista(); }
    return;
  }
  const { puntaje, puntaje_maximo } = res.data.data;
  cerrar();
  msg(`Prueba enviada. Tu puntaje: ${puntaje} / ${puntaje_maximo}`, 'success');
  await cargarLista();
}

btnEnviar.addEventListener('click', () => enviar(false));
document.getElementById('btnSalir').addEventListener('click', () => {
  if (confirm('Si sales sin enviar, la prueba seguirá pendiente. ¿Salir?')) cerrar();
});
document.getElementById('logoutButton').addEventListener('click', async () => { await api.logout(); window.location.href = 'login.html'; });
cargarLista();

const pool = require('../db');
const { HttpError, idValido, enviarError } = require('../utils/http');

const EXTENSIONES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'png', 'jpg', 'jpeg', 'zip'];
const FECHA_SEL = `to_char(t.fecha_limite, 'YYYY-MM-DD') AS fecha_limite`;
const num = (v) => (v === null || v === undefined ? null : Number(v));

function nombreArchivo(req) {
  let n = '';
  try { n = decodeURIComponent(req.get('x-filename') || ''); } catch (_) { n = ''; }
  n = n.replace(/[\\/\r\n\0"]/g, '_').trim().slice(-150);
  const ext = n.includes('.') ? n.split('.').pop().toLowerCase() : '';
  if (!n || !EXTENSIONES.includes(ext)) {
    throw new HttpError(400, `Tipo de archivo no permitido. Usa: ${EXTENSIONES.join(', ')}`);
  }
  return n;
}

function enviarArchivo(res, fila) {
  if (!fila || !fila.archivo) throw new HttpError(404, 'Archivo no encontrado');
  res.set({
    'Content-Type': 'application/octet-stream',   // siempre descarga, nunca se ejecuta en el navegador
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fila.archivo_nombre)}`,
    'Content-Length': fila.archivo.length,
    'Cache-Control': 'private, no-store'
  });
  res.status(200).send(fila.archivo);
}

exports.entregar = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    if (!id) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const nombre = nombreArchivo(req);
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) throw new HttpError(400, 'Adjunta un archivo');

    const t = await pool.query('SELECT clase_id FROM tareas WHERE id = $1', [id]);
    if (t.rows.length === 0) throw new HttpError(404, 'Tarea no encontrada');
    const insc = await pool.query('SELECT 1 FROM clase_alumnos WHERE clase_id = $1 AND alumno_id = $2',
      [t.rows[0].clase_id, req.session.userId]);
    if (insc.rows.length === 0) throw new HttpError(403, 'Esta tarea no pertenece a una de tus clases');

    const previa = await pool.query('SELECT nota FROM tareas_hechas WHERE tarea_id = $1 AND alumno_id = $2',
      [id, req.session.userId]);
    if (previa.rows[0] && previa.rows[0].nota !== null) {
      throw new HttpError(409, 'La tarea ya fue calificada: no puedes cambiar el archivo');
    }
    await pool.query(
      `INSERT INTO tareas_hechas (tarea_id, alumno_id, archivo_nombre, archivo_tamano, archivo, hecha_en)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (tarea_id, alumno_id) DO UPDATE
         SET archivo_nombre = EXCLUDED.archivo_nombre, archivo_tamano = EXCLUDED.archivo_tamano,
             archivo = EXCLUDED.archivo, hecha_en = NOW()`,
      [id, req.session.userId, nombre, buf.length, buf]);
    res.status(200).json({ status: 'success', message: 'Archivo enviado correctamente',
      data: { id, hecha: true, archivo_nombre: nombre } });
  } catch (e) { enviarError(res, e, 'Error al enviar el archivo'); }
};

exports.miArchivo = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    if (!id) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const r = await pool.query(
      'SELECT archivo, archivo_nombre FROM tareas_hechas WHERE tarea_id = $1 AND alumno_id = $2',
      [id, req.session.userId]);
    enviarArchivo(res, r.rows[0]);
  } catch (e) { enviarError(res, e, 'Error al descargar el archivo'); }
};

exports.archivoDeAlumno = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    const alumnoId = idValido(req.params.alumnoId);
    if (!id || !alumnoId) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const r = await pool.query(
      `SELECT th.archivo, th.archivo_nombre
         FROM tareas_hechas th
         JOIN tareas t ON t.id = th.tarea_id
         JOIN clases c ON c.id = t.clase_id AND c.docente_id = $3
        WHERE th.tarea_id = $1 AND th.alumno_id = $2`,
      [id, alumnoId, req.session.userId]);
    enviarArchivo(res, r.rows[0]);
  } catch (e) { enviarError(res, e, 'Error al descargar el archivo'); }
};

exports.calificar = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    const alumnoId = idValido(req.params.alumnoId);
    if (!id || !alumnoId) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const b = req.body || {};
    let nota = null;
    if (b.nota !== null && b.nota !== undefined && b.nota !== '') {
      nota = Number(b.nota);
      if (!Number.isFinite(nota) || nota < 0 || nota > 20) throw new HttpError(400, 'La nota debe estar entre 0 y 20');
      nota = Math.round(nota * 100) / 100;
    }
    const r = await pool.query(
      `UPDATE tareas_hechas th
          SET nota = $3::numeric,
              calificada_en = CASE WHEN $3::numeric IS NULL THEN NULL ELSE NOW() END
         FROM tareas t
         JOIN clases c ON c.id = t.clase_id
        WHERE th.tarea_id = t.id AND th.tarea_id = $1 AND th.alumno_id = $2 AND c.docente_id = $4
        RETURNING th.nota`,
      [id, alumnoId, nota, req.session.userId]);
    if (r.rows.length === 0) throw new HttpError(404, 'El alumno aún no entregó esta tarea');
    res.status(200).json({ status: 'success', message: 'Nota guardada', data: { nota: num(r.rows[0].nota) } });
  } catch (e) { enviarError(res, e, 'Error al guardar la nota'); }
};

exports.estadoTarea = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    if (!id) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const dueno = await pool.query(
      `SELECT t.id FROM tareas t JOIN clases c ON c.id = t.clase_id WHERE t.id = $1 AND c.docente_id = $2`,
      [id, req.session.userId]);
    if (dueno.rows.length === 0) throw new HttpError(404, 'Tarea no encontrada');
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellidos, u.dni, (th.tarea_id IS NOT NULL) AS hecha, th.hecha_en,
              th.archivo_nombre, th.nota
         FROM tareas t
         JOIN clase_alumnos ca ON ca.clase_id = t.clase_id
         JOIN usuarios u ON u.id = ca.alumno_id
         LEFT JOIN tareas_hechas th ON th.tarea_id = t.id AND th.alumno_id = u.id
        WHERE t.id = $1 ORDER BY u.apellidos, u.nombre`, [id]);
    const data = r.rows.map((x) => ({ ...x, nota: num(x.nota) }));
    res.status(200).json({ status: 'success', results: data.length, data });
  } catch (e) { enviarError(res, e, 'Error al obtener el estado de la tarea'); }
};

exports.misTareas = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT t.id, t.titulo, t.descripcion, ${FECHA_SEL}, c.nombre AS clase,
              (th.alumno_id IS NOT NULL) AS hecha, th.archivo_nombre, th.nota
         FROM tareas t
         JOIN clases c ON c.id = t.clase_id
         JOIN clase_alumnos ca ON ca.clase_id = c.id AND ca.alumno_id = $1
         LEFT JOIN tareas_hechas th ON th.tarea_id = t.id AND th.alumno_id = $1
        ORDER BY hecha, t.fecha_limite NULLS LAST, t.id`, [req.session.userId]);
    const data = r.rows.map((x) => ({ ...x, nota: num(x.nota) }));
    res.status(200).json({ status: 'success', results: data.length, data });
  } catch (e) { enviarError(res, e, 'Error al obtener tus tareas'); }
};

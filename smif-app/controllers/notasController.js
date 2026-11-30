const pool = require('../db');
const { HttpError, idValido, enviarError } = require('../utils/http');

const num = (v) => (v === null || v === undefined ? null : Number(v));

exports.mias = async (req, res) => {
  try {
    const uid = req.session.userId;
    const pruebas = await pool.query(
      `SELECT p.id, p.titulo, c.nombre AS clase, r.puntaje, p.puntaje_maximo, r.rendida_en
         FROM resultados_pruebas r
         JOIN pruebas p ON p.id = r.prueba_id
         JOIN clases c ON c.id = p.clase_id
        WHERE r.alumno_id = $1 ORDER BY r.rendida_en DESC`, [uid]);
    const tareas = await pool.query(
      `SELECT t.id, t.titulo, c.nombre AS clase, (th.alumno_id IS NOT NULL) AS hecha,
              th.hecha_en, th.archivo_nombre, th.nota
         FROM tareas t
         JOIN clases c ON c.id = t.clase_id
         JOIN clase_alumnos ca ON ca.clase_id = c.id AND ca.alumno_id = $1
         LEFT JOIN tareas_hechas th ON th.tarea_id = t.id AND th.alumno_id = $1
        ORDER BY t.id DESC`, [uid]);
    res.status(200).json({
      status: 'success',
      data: {
        pruebas: pruebas.rows.map((x) => ({ ...x, puntaje: num(x.puntaje), puntaje_maximo: num(x.puntaje_maximo) })),
        tareas: tareas.rows.map((x) => ({ ...x, nota: num(x.nota) }))
      }
    });
  } catch (e) { enviarError(res, e, 'Error al obtener tus notas'); }
};

exports.deClase = async (req, res) => {
  try {
    const claseId = idValido(req.params.id);
    if (!claseId) throw new HttpError(400, 'El ID debe ser un entero positivo');
    const clase = await pool.query('SELECT id, nombre FROM clases WHERE id = $1 AND docente_id = $2',
      [claseId, req.session.userId]);
    if (clase.rows.length === 0) throw new HttpError(404, 'Clase no encontrada');

    const q = (sql) => pool.query(sql, [claseId]);
    const [alumnos, pruebas, resultados, tareas, entregas] = await Promise.all([
      q(`SELECT u.id, u.nombre, u.apellidos, u.dni
           FROM clase_alumnos ca JOIN usuarios u ON u.id = ca.alumno_id
          WHERE ca.clase_id = $1 ORDER BY u.apellidos, u.nombre`),
      q(`SELECT id, titulo, puntaje_maximo FROM pruebas WHERE clase_id = $1 AND estado = 'publicada' ORDER BY id`),
      q(`SELECT r.prueba_id, r.alumno_id, r.puntaje
           FROM resultados_pruebas r JOIN pruebas p ON p.id = r.prueba_id WHERE p.clase_id = $1`),
      q(`SELECT id, titulo FROM tareas WHERE clase_id = $1 ORDER BY fecha_limite NULLS LAST, id`),
      q(`SELECT th.tarea_id, th.alumno_id, th.hecha_en, th.archivo_nombre, th.nota
           FROM tareas_hechas th JOIN tareas t ON t.id = th.tarea_id WHERE t.clase_id = $1`)
    ]);
    res.status(200).json({
      status: 'success',
      data: {
        clase: clase.rows[0],
        alumnos: alumnos.rows,
        pruebas: pruebas.rows.map((x) => ({ ...x, puntaje_maximo: num(x.puntaje_maximo) })),
        resultados: resultados.rows.map((x) => ({ ...x, puntaje: num(x.puntaje) })),
        tareas: tareas.rows,
        entregas: entregas.rows.map((x) => ({ ...x, nota: num(x.nota) }))
      }
    });
  } catch (e) { enviarError(res, e, 'Error al obtener las notas de la clase'); }
};

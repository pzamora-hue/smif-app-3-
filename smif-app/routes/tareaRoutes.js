const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');
const tarea = require('../controllers/tareaController');
const entrega = require('../controllers/entregaController');

const subida = express.raw({ type: () => true, limit: '5mb' });

router.get('/', authMiddleware, requireRole('alumno'), entrega.misTareas);
router.put('/:id', authMiddleware, requireRole('docente'), tarea.updateTarea);
router.delete('/:id', authMiddleware, requireRole('docente'), tarea.deleteTarea);
router.get('/:id/estado', authMiddleware, requireRole('docente'), entrega.estadoTarea);

router.post('/:id/hecha', authMiddleware, requireRole('alumno'), tarea.marcarHecha);
router.post('/:id/entrega', authMiddleware, requireRole('alumno'), subida, entrega.entregar);
router.get('/:id/mi-archivo', authMiddleware, requireRole('alumno'), entrega.miArchivo);

router.get('/:id/entrega/:alumnoId/archivo', authMiddleware, requireRole('docente'), entrega.archivoDeAlumno);
router.put('/:id/entrega/:alumnoId/nota', authMiddleware, requireRole('docente'), entrega.calificar);

module.exports = router;

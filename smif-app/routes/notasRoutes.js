const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');
const notas = require('../controllers/notasController');

router.get('/mias', authMiddleware, requireRole('alumno'), notas.mias);
router.get('/clases/:id', authMiddleware, requireRole('docente'), notas.deClase);

module.exports = router;

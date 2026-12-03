const express = require('express');
const router = express.Router();
const {
    crearPrestamo,
    registrarDevolucion,
    renovarPrestamo,
    obtenerPrestamosActivos,
    obtenerPrestamosVencidos,
    obtenerReporteVencidos,
    obtenerHistorialPrestamos,
    actualizarEstadoMulta,
    obtenerMetricasDashboard
} = require('../controller/prestamos.controller');

// Requerimiento 3: Registrar préstamo, renovaciones y devoluciones
router.post('/', crearPrestamo);
router.put('/:id/devolucion', registrarDevolucion);
router.put('/:id/renovar', renovarPrestamo);

// Requerimiento 3: Préstamos activos
router.get('/activos', obtenerPrestamosActivos);

// Requerimiento 4: Préstamos vencidos, cálculo de multas y reporte de morosidad
router.get('/vencidos', obtenerPrestamosVencidos);
router.get('/reporte-vencidos', obtenerReporteVencidos);
router.put('/multas/:id', actualizarEstadoMulta);

// Requerimiento 5: Historial de préstamos
router.get('/historial', obtenerHistorialPrestamos);

// Métricas agregadas para Dashboard
router.get('/metricas', obtenerMetricasDashboard);

module.exports = router;

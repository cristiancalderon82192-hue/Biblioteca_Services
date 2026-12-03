const express = require('express');
const router = express.Router();
const {
    obtenerReservas,
    crearReserva,
    actualizarEstadoReserva
} = require('../controller/reservas.controller');

router.get('/', obtenerReservas);
router.post('/', crearReserva);
router.put('/:id/estado', actualizarEstadoReserva);

module.exports = router;

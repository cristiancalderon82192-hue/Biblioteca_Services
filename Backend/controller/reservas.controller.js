const pool = require('../db');
const { MAX_PRESTAMOS_SIMULTANEOS } = require('../utils/reglasPrestamos');

const obtenerReservas = async (req, res) => {
    try {
        const { estado } = req.query;
        let query = `
            SELECT 
                r.id_reserva,
                r.fecha_reserva,
                r.estado,
                r.observaciones,
                l.id_libro,
                l.titulo AS libro_titulo,
                l.isbn AS libro_isbn,
                l.autor AS libro_autor,
                l.categoria AS libro_categoria,
                l.ubicacion AS libro_ubicacion,
                l.copias_disponibles,
                l.copias_totales,
                u.id_usuario,
                u.documento_identidad AS usuario_documento,
                CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre,
                u.email AS usuario_email,
                u.telefono AS usuario_telefono,
                u.tipo_usuario AS usuario_tipo
            FROM reservas r
            JOIN libros l ON r.id_libro = l.id_libro
            JOIN usuarios u ON r.id_usuario = u.id_usuario
            WHERE 1=1
        `;
        const params = [];

        if (estado && estado !== 'Todas') {
            query += ' AND r.estado = ?';
            params.push(estado);
        }

        query += " ORDER BY FIELD(r.estado, 'Pendiente', 'Completada', 'Cancelada'), r.fecha_reserva ASC";

        const [reservas] = await pool.query(query, params);
        res.status(200).json(reservas);
    } catch (error) {
        console.error('Error al obtener reservas:', error);
        res.status(500).json({ error: 'Error al consultar las reservas de libros.' });
    }
};

const crearReserva = async (req, res) => {
    const { id_libro, id_usuario, documento_identidad, observaciones } = req.body;

    if (!id_libro || (!id_usuario && !documento_identidad)) {
        return res.status(400).json({
            error: 'El libro y el lector (ID o número de documento) son obligatorios para reservar.'
        });
    }

    try {
        // 1. Buscar libro
        const [libros] = await pool.query(
            'SELECT id_libro, titulo, copias_disponibles FROM libros WHERE id_libro = ?',
            [id_libro]
        );
        if (libros.length === 0) {
            return res.status(404).json({ error: 'El libro seleccionado no existe.' });
        }

        // 2. Buscar usuario por ID o documento
        const [usuarios] = id_usuario
            ? await pool.query('SELECT id_usuario, nombre, apellido, estado FROM usuarios WHERE id_usuario = ?', [id_usuario])
            : await pool.query('SELECT id_usuario, nombre, apellido, estado FROM usuarios WHERE documento_identidad = ?', [String(documento_identidad).trim()]);

        if (usuarios.length === 0) {
            return res.status(404).json({
                error: 'No se encontró un lector registrado con ese documento. Solicita tu registro en biblioteca.'
            });
        }

        const usuario = usuarios[0];
        if (usuario.estado !== 'Activo') {
            return res.status(400).json({
                error: `El lector ${usuario.nombre} ${usuario.apellido} se encuentra en estado "${usuario.estado}" y no puede generar reservas.`
            });
        }

        // 2b. Verificar que no tenga ya 3 libros en préstamo activo
        const [activos] = await pool.query(
            "SELECT COUNT(*) AS total FROM prestamos WHERE id_usuario = ? AND estado IN ('Activo', 'Vencido')",
            [usuario.id_usuario]
        );
        if ((Number(activos[0].total) || 0) >= MAX_PRESTAMOS_SIMULTANEOS) {
            return res.status(400).json({
                error: `El lector ya tiene ${MAX_PRESTAMOS_SIMULTANEOS} libros en préstamo activo y no puede pedir más hasta devolver alguno.`
            });
        }

        // 3. Evitar reserva duplicada pendiente del mismo usuario para el mismo libro
        const [duplicadas] = await pool.query(
            "SELECT id_reserva FROM reservas WHERE id_libro = ? AND id_usuario = ? AND estado = 'Pendiente'",
            [id_libro, usuario.id_usuario]
        );
        if (duplicadas.length > 0) {
            return res.status(409).json({
                error: 'Este lector ya tiene una reserva pendiente para este título.'
            });
        }

        const [result] = await pool.query(
            "INSERT INTO reservas (id_libro, id_usuario, estado, observaciones) VALUES (?, ?, 'Pendiente', ?)",
            [id_libro, usuario.id_usuario, observaciones ? String(observaciones).trim() : null]
        );

        res.status(201).json({
            mensaje: `Reserva #${result.insertId} registrada para "${libros[0].titulo}" a nombre de ${usuario.nombre} ${usuario.apellido}.`,
            id_reserva: result.insertId
        });
    } catch (error) {
        console.error('Error al crear reserva:', error);
        res.status(500).json({ error: 'Error interno al registrar la reserva.' });
    }
};

const actualizarEstadoReserva = async (req, res) => {
    const { id } = req.params;
    const { estado } = req.body;

    if (!['Pendiente', 'Completada', 'Cancelada'].includes(estado)) {
        return res.status(400).json({ error: 'Estado de reserva inválido.' });
    }

    try {
        const [result] = await pool.query(
            'UPDATE reservas SET estado = ? WHERE id_reserva = ?',
            [estado, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Reserva no encontrada.' });
        }

        res.status(200).json({ mensaje: `Reserva marcada como "${estado}".` });
    } catch (error) {
        console.error('Error al actualizar reserva:', error);
        res.status(500).json({ error: 'Error interno al actualizar la reserva.' });
    }
};

module.exports = {
    obtenerReservas,
    crearReserva,
    actualizarEstadoReserva
};

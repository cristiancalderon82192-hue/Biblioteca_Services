const MAX_PRESTAMOS_SIMULTANEOS = 3;
const MAX_RENOVACIONES_PRESTAMO = 2;

/**
 * Valida reglas de negocio para autorizar un nuevo préstamo.
 */
function validarAutorizacionPrestamo({
    estadoUsuario,
    tieneMultasPendientes,
    copiasDisponibles,
    prestamosActivosUsuario = 0,
    maxPrestamosSimultaneos = MAX_PRESTAMOS_SIMULTANEOS
}) {
    if (estadoUsuario !== 'Activo') {
        return { autorizado: false, codigo: 400, motivo: 'Usuario no activo' };
    }
    if (tieneMultasPendientes) {
        return { autorizado: false, codigo: 400, motivo: 'Usuario con multas pendientes' };
    }
    if (prestamosActivosUsuario >= maxPrestamosSimultaneos) {
        return {
            autorizado: false,
            codigo: 400,
            motivo: `Límite alcanzado: máximo ${maxPrestamosSimultaneos} préstamos simultáneos por usuario`
        };
    }
    if (copiasDisponibles <= 0) {
        return { autorizado: false, codigo: 400, motivo: 'Sin copias disponibles' };
    }
    return { autorizado: true, codigo: 201, copiasRestantes: copiasDisponibles - 1 };
}

/**
 * Normaliza una fecha ('YYYY-MM-DD', ISO string o Date de MySQL) a medianoche UTC sin desfase horario.
 */
function toUtcDateOnly(input) {
    if (typeof input === 'string') {
        const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
        }
        const parsed = new Date(input);
        return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
    }
    const d = new Date(input);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

/**
 * Valida y calcula la nueva fecha de devolución al renovar un préstamo activo.
 */
function calcularRenovacionPrestamo({
    estadoPrestamo,
    fechaDevolucionEsperada,
    renovacionesActuales = 0,
    diasExtension = 7,
    fechaReferencia = new Date()
}) {
    if (estadoPrestamo !== 'Activo') {
        return { permitido: false, motivo: 'Solo se pueden renovar préstamos en estado Activo.' };
    }

    const esperada = toUtcDateOnly(fechaDevolucionEsperada);
    const hoy = toUtcDateOnly(fechaReferencia);

    if (esperada < hoy) {
        return { permitido: false, motivo: 'No se puede renovar un préstamo que ya está vencido.' };
    }

    if (renovacionesActuales >= MAX_RENOVACIONES_PRESTAMO) {
        return {
            permitido: false,
            motivo: `El préstamo ya alcanzó el máximo de ${MAX_RENOVACIONES_PRESTAMO} renovaciones.`
        };
    }

    const dias = parseInt(diasExtension, 10);
    if (Number.isNaN(dias) || dias < 1 || dias > 30) {
        return { permitido: false, motivo: 'Los días de extensión deben estar entre 1 y 30.' };
    }

    const nuevaFecha = new Date(esperada.getTime());
    nuevaFecha.setUTCDate(nuevaFecha.getUTCDate() + dias);

    return {
        permitido: true,
        nuevaFechaDevolucion: nuevaFecha.toISOString().split('T')[0],
        nuevasRenovaciones: renovacionesActuales + 1
    };
}

module.exports = {
    MAX_PRESTAMOS_SIMULTANEOS,
    MAX_RENOVACIONES_PRESTAMO,
    validarAutorizacionPrestamo,
    calcularRenovacionPrestamo
};

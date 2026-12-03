/**
 * Utilidades para construir el Reporte de Préstamos Vencidos y
 * clasificación de puntualidad/morosidad por persona.
 */

function clasificarCumplimientoUsuario(row) {
    const totalPrestamos = Number(row.total_prestamos) || 0;
    const devueltosATiempo = Number(row.devueltos_a_tiempo) || 0;
    const prestamosConMora = Number(row.prestamos_con_mora) || 0;
    const vencidosActivos = Number(row.vencidos_activos) || 0;
    const totalDiasMora = Number(row.total_dias_mora) || 0;
    const multaPendienteTotal = Number(row.multa_pendiente_total) || 0;

    const prestamosEvaluados = devueltosATiempo + prestamosConMora;
    const puntualidadPct = prestamosEvaluados > 0
        ? Math.round((devueltosATiempo / prestamosEvaluados) * 100)
        : null;

    let clasificacion = 'Puntual (Sin retrasos)';
    let nivelRiesgo = 'bajo';

    if (vencidosActivos > 0) {
        clasificacion = 'En mora activa';
        nivelRiesgo = 'alto';
    } else if (prestamosEvaluados === 0) {
        clasificacion = 'Sin historial cerrado';
        nivelRiesgo = 'neutro';
    } else if (prestamosConMora === 0) {
        clasificacion = 'Puntual (Sin retrasos)';
        nivelRiesgo = 'bajo';
    } else if (prestamosConMora === 1 && puntualidadPct >= 70) {
        clasificacion = 'Retraso ocasional';
        nivelRiesgo = 'medio';
    } else {
        clasificacion = 'Se tarda con frecuencia';
        nivelRiesgo = 'alto';
    }

    return {
        ...row,
        total_prestamos: totalPrestamos,
        devueltos_a_tiempo: devueltosATiempo,
        prestamos_con_mora: prestamosConMora,
        vencidos_activos: vencidosActivos,
        total_dias_mora: totalDiasMora,
        multa_pendiente_total: multaPendienteTotal,
        puntualidad_pct: puntualidadPct,
        clasificacion,
        nivel_riesgo: nivelRiesgo
    };
}

function construirReporteVencidos(detalleVencidos = [], resumenUsuarios = []) {
    const librosPorUsuario = new Map();

    for (const item of detalleVencidos) {
        if (!librosPorUsuario.has(item.id_usuario)) {
            librosPorUsuario.set(item.id_usuario, []);
        }
        librosPorUsuario.get(item.id_usuario).push({
            id_prestamo: item.id_prestamo,
            id_libro: item.id_libro,
            libro_titulo: item.libro_titulo,
            libro_isbn: item.libro_isbn,
            libro_editorial: item.libro_editorial || null,
            libro_ubicacion: item.libro_ubicacion || null,
            fecha_prestamo: item.fecha_prestamo,
            fecha_devolucion_esperada: item.fecha_devolucion_esperada,
            fecha_devolucion_real: item.fecha_devolucion_real,
            estado_prestamo: item.estado,
            dias_mora: Number(item.dias_mora) || 0,
            monto_multa: Number(item.monto_multa) || 0,
            multa_estado: item.multa_estado,
            id_multa: item.id_multa || null
        });
    }

    const personas = resumenUsuarios.map((u) => {
        const clasificado = clasificarCumplimientoUsuario(u);
        return {
            ...clasificado,
            libros_en_mora: librosPorUsuario.get(u.id_usuario) || []
        };
    });

    const personasEnMoraActiva = personas.filter((p) => p.vencidos_activos > 0).length;
    const personasConHistorialMora = personas.filter((p) => p.prestamos_con_mora > 0).length;
    const personasPuntuales = personas.filter(
        (p) => p.prestamos_con_mora === 0 && p.devueltos_a_tiempo > 0
    ).length;

    return {
        resumen: {
            totalRegistrosEnMora: detalleVencidos.length,
            personasEnMoraActiva,
            personasConHistorialMora,
            personasPuntuales,
            totalMultasPendientes: detalleVencidos
                .filter((d) => d.multa_estado === 'Pendiente')
                .reduce((acc, d) => acc + (Number(d.monto_multa) || 0), 0)
        },
        detalleVencidos,
        personas
    };
}

module.exports = {
    clasificarCumplimientoUsuario,
    construirReporteVencidos
};

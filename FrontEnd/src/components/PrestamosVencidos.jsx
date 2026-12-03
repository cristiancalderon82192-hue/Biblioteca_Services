import { useState, useEffect } from 'react';
import api from '../api/config';
import ComprobanteModal from './ComprobanteModal';

const escapeCsv = (value) => {
    if (value === null || value === undefined) return '""';
    const str = String(value).replace(/"/g, '""');
    return `"${str}"`;
};

const formatearFecha = (fecha) => {
    if (!fecha) return 'Pendiente';
    return new Date(fecha).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

const PrestamosVencidos = () => {
    const [vencidosData, setVencidosData] = useState({ tarifaDiaria: 1000, totalVencidos: 0, prestamosVencidos: [] });
    const [reporteData, setReporteData] = useState({
        resumen: {
            totalRegistrosEnMora: 0,
            personasEnMoraActiva: 0,
            personasConHistorialMora: 0,
            personasPuntuales: 0,
            totalMultasPendientes: 0
        },
        detalleVencidos: [],
        personas: []
    });
    const [vistaActiva, setVistaActiva] = useState('gestion'); // 'gestion' | 'reporte'
    const [filtroReporte, setFiltroReporte] = useState('todos'); // 'todos' | 'activos' | 'tardones' | 'puntuales'
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [notificacion, setNotificacion] = useState({ visible: false, tipo: '', mensaje: '' });
    const [prestamoDevolver, setPrestamoDevolver] = useState(null);
    const [comprobanteActivo, setComprobanteActivo] = useState(null);

    const notificar = (tipo, mensaje) => {
        setNotificacion({ visible: true, tipo, mensaje });
        setTimeout(() => setNotificacion({ visible: false, tipo: '', mensaje: '' }), 5000);
    };

    const cargarVencidos = async () => {
        setLoading(true);
        try {
            const [resVencidos, resReporte] = await Promise.all([
                api.get('/api/prestamos/vencidos'),
                api.get('/api/prestamos/reporte-vencidos')
            ]);
            setVencidosData(resVencidos.data);
            setReporteData(resReporte.data);
        } catch (error) {
            console.error('Error al cargar préstamos vencidos:', error);
            notificar('error', 'No se pudieron consultar los préstamos vencidos.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarVencidos();
    }, []);

    const handleActualizarMulta = async (idMulta, nuevoEstado) => {
        try {
            const res = await api.put(`/api/prestamos/multas/${idMulta}`, { nuevo_estado: nuevoEstado });
            notificar('success', res.data.mensaje);
            cargarVencidos();
        } catch (error) {
            notificar('error', error.response?.data?.error || 'Error al actualizar estado de la multa.');
        }
    };

    const handleProcesarDevolucion = async () => {
        if (!prestamoDevolver) return;
        try {
            const res = await api.put(`/api/prestamos/${prestamoDevolver.id_prestamo}/devolucion`, {
                fecha_devolucion_real: new Date().toISOString().split('T')[0],
                observaciones: 'Devolución recibida con retraso.'
            });
            notificar('success', res.data.mensaje);
            setPrestamoDevolver(null);
            cargarVencidos();
        } catch (error) {
            notificar('error', error.response?.data?.error || 'Error al recibir devolución.');
            setPrestamoDevolver(null);
        }
    };

    const query = searchTerm.trim().toLowerCase();

    const listaFiltrada = vencidosData.prestamosVencidos.filter((p) => {
        if (!query) return true;
        return (
            (p.libro_titulo && p.libro_titulo.toLowerCase().includes(query)) ||
            (p.libro_isbn && p.libro_isbn.toLowerCase().includes(query)) ||
            (p.usuario_nombre && p.usuario_nombre.toLowerCase().includes(query)) ||
            (p.usuario_documento && p.usuario_documento.toLowerCase().includes(query)) ||
            (p.usuario_email && p.usuario_email.toLowerCase().includes(query)) ||
            (p.usuario_telefono && p.usuario_telefono.toLowerCase().includes(query))
        );
    });

    const detalleReporteFiltrado = (reporteData.detalleVencidos || []).filter((item) => {
        const coincideTexto = !query || (
            (item.libro_titulo && item.libro_titulo.toLowerCase().includes(query)) ||
            (item.libro_isbn && item.libro_isbn.toLowerCase().includes(query)) ||
            (item.usuario_nombre && item.usuario_nombre.toLowerCase().includes(query)) ||
            (item.usuario_documento && item.usuario_documento.toLowerCase().includes(query)) ||
            (item.usuario_email && item.usuario_email.toLowerCase().includes(query)) ||
            (item.usuario_telefono && item.usuario_telefono.toLowerCase().includes(query))
        );
        if (!coincideTexto) return false;
        if (filtroReporte === 'activos') return item.estado === 'Vencido';
        return true;
    });

    const personasReporteFiltradas = (reporteData.personas || []).filter((persona) => {
        const coincideTexto = !query || (
            (persona.usuario_nombre && persona.usuario_nombre.toLowerCase().includes(query)) ||
            (persona.usuario_documento && persona.usuario_documento.toLowerCase().includes(query)) ||
            (persona.usuario_email && persona.usuario_email.toLowerCase().includes(query)) ||
            (persona.usuario_telefono && persona.usuario_telefono.toLowerCase().includes(query)) ||
            (persona.libros_en_mora || []).some(
                (l) => l.libro_titulo?.toLowerCase().includes(query) || l.libro_isbn?.toLowerCase().includes(query)
            )
        );
        if (!coincideTexto) return false;

        if (filtroReporte === 'activos') return persona.vencidos_activos > 0;
        if (filtroReporte === 'tardones') return persona.prestamos_con_mora > 0;
        if (filtroReporte === 'puntuales') return persona.prestamos_con_mora === 0 && persona.devueltos_a_tiempo > 0;
        return persona.total_prestamos > 0 || persona.prestamos_con_mora > 0;
    });

    const handleExportarCSV = () => {
        const filas = detalleReporteFiltrado;
        if (filas.length === 0 && personasReporteFiltradas.length === 0) {
            notificar('error', 'No hay registros en el reporte actual para exportar.');
            return;
        }

        const encabezadosDetalle = [
            'ID Prestamo',
            'Persona',
            'Documento',
            'Tipo Usuario',
            'Estado Usuario',
            'Telefono',
            'Correo',
            'Libro en Mora',
            'ISBN',
            'Ubicacion',
            'Fecha Prestamo',
            'Fecha Limite',
            'Fecha Devolucion Real',
            'Estado Prestamo',
            'Dias de Mora',
            'Monto Multa',
            'Estado Multa'
        ];

        const lineas = [encabezadosDetalle.map(escapeCsv).join(';')];

        for (const row of filas) {
            lineas.push([
                row.id_prestamo,
                row.usuario_nombre,
                row.usuario_documento,
                row.usuario_tipo || '',
                row.usuario_estado || '',
                row.usuario_telefono || 'Sin telefono',
                row.usuario_email,
                row.libro_titulo,
                row.libro_isbn,
                row.libro_ubicacion || '',
                row.fecha_prestamo ? String(row.fecha_prestamo).split('T')[0] : '',
                row.fecha_devolucion_esperada ? String(row.fecha_devolucion_esperada).split('T')[0] : '',
                row.fecha_devolucion_real ? String(row.fecha_devolucion_real).split('T')[0] : 'Sin devolver',
                row.estado,
                row.dias_mora,
                row.monto_multa,
                row.multa_estado
            ].map(escapeCsv).join(';'));
        }

        // Agregar resumen de puntualidad por persona al final del CSV
        lineas.push('');
        lineas.push([
            'RESUMEN DE PUNTUALIDAD POR PERSONA',
            'Documento',
            'Tipo',
            'Telefono',
            'Correo',
            'Total Prestamos',
            'A Tiempo',
            'Con Mora/Retraso',
            'Vencidos Activos',
            '% Puntualidad',
            'Total Dias Mora',
            'Multa Pendiente',
            'Clasificacion'
        ].map(escapeCsv).join(';'));

        for (const p of personasReporteFiltradas) {
            lineas.push([
                p.usuario_nombre,
                p.usuario_documento,
                p.usuario_tipo,
                p.usuario_telefono || 'Sin telefono',
                p.usuario_email,
                p.total_prestamos,
                p.devueltos_a_tiempo,
                p.prestamos_con_mora,
                p.vencidos_activos,
                p.puntualidad_pct !== null ? `${p.puntualidad_pct}%` : 'Sin historial',
                p.total_dias_mora,
                p.multa_pendiente_total,
                p.clasificacion
            ].map(escapeCsv).join(';'));
        }

        const csvContent = '\uFEFF' + lineas.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `reporte_vencidos_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        notificar('success', 'Reporte exportado correctamente en formato CSV.');
    };

    const handleImprimirReporte = () => {
        setVistaActiva('reporte');
        setTimeout(() => window.print(), 150);
    };

    const totalMultasPendientes = vencidosData.prestamosVencidos
        .filter((p) => p.multa_estado === 'Pendiente')
        .reduce((acc, curr) => acc + Number(curr.monto_multa || 0), 0);

    return (
        <div className="w-full space-y-6">

            {/* Banner de Notificación */}
            {notificacion.visible && (
                <div className={`p-4 rounded-xl text-white shadow-xl flex items-center justify-between transition-all duration-300 ${
                    notificacion.tipo === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}>
                    <span className="font-medium text-sm">{notificacion.mensaje}</span>
                </div>
            )}

            {/* Cabecera y Tarjetas KPI */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                <div className="bg-gradient-to-br from-rose-500 to-rose-600 p-6 rounded-2xl text-white shadow-lg shadow-rose-500/20">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-rose-100 text-sm font-medium">Préstamos Vencidos en Mora</p>
                            <h3 className="text-3xl font-extrabold mt-1">{vencidosData.totalVencidos}</h3>
                        </div>
                        <div className="p-3 bg-white/20 rounded-xl">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        </div>
                    </div>
                    <p className="text-xs text-rose-100 mt-4 flex items-center gap-1">
                        <span>⚠️ Ejemplares que superaron la fecha límite</span>
                    </p>
                </div>

                <div className="bg-gradient-to-br from-amber-500 to-amber-600 p-6 rounded-2xl text-white shadow-lg shadow-amber-500/20">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-amber-100 text-sm font-medium">Multas Pendientes por Cobrar</p>
                            <h3 className="text-3xl font-extrabold mt-1">${totalMultasPendientes.toLocaleString()}</h3>
                        </div>
                        <div className="p-3 bg-white/20 rounded-xl">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        </div>
                    </div>
                    <p className="text-xs text-amber-100 mt-4">Calculadas según los días de mora</p>
                </div>

                <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-6 rounded-2xl text-white shadow-lg shadow-indigo-500/20">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-indigo-100 text-sm font-medium">Tarifa de Multa Institucional</p>
                            <h3 className="text-3xl font-extrabold mt-1">${(vencidosData.tarifaDiaria || 1000).toLocaleString()} <span className="text-sm font-normal">/ día</span></h3>
                        </div>
                        <div className="p-3 bg-white/20 rounded-xl">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                        </div>
                    </div>
                    <p className="text-xs text-indigo-100 mt-4">Aplicada automáticamente al vencer el plazo</p>
                </div>
            </div>

            {/* Selector de Vista + Acciones de Reporte */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => setVistaActiva('gestion')}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                            vistaActiva === 'gestion'
                                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                                : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                        Gestión de Vencidos y Multas
                    </button>
                    <button
                        onClick={() => setVistaActiva('reporte')}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                            vistaActiva === 'reporte'
                                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        <span>Reporte de Vencidos y Puntualidad</span>
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={handleExportarCSV}
                        className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        title="Descargar reporte en Excel / CSV"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        <span>Exportar CSV</span>
                    </button>
                    <button
                        onClick={handleImprimirReporte}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        title="Imprimir o guardar reporte como PDF"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                        <span>Imprimir Reporte</span>
                    </button>
                </div>
            </div>

            {/* Buscador */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-3">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                    <input
                        type="text"
                        placeholder="Buscar por usuario moroso, cédula, teléfono, correo o libro vencido..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 outline-none text-sm bg-white"
                    />
                </div>
                {vistaActiva === 'reporte' && (
                    <select
                        value={filtroReporte}
                        onChange={(e) => setFiltroReporte(e.target.value)}
                        className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                    >
                        <option value="todos">Todos los registros</option>
                        <option value="activos">Solo en mora actual (sin devolver)</option>
                        <option value="tardones">Personas con historial de retraso</option>
                        <option value="puntuales">Personas puntuales (sin retrasos)</option>
                    </select>
                )}
                <button onClick={cargarVencidos} className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors" title="Actualizar">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-16">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-rose-600"></div>
                </div>
            ) : vistaActiva === 'gestion' ? (
                /* VISTA 1: GESTIÓN OPERATIVA DE VENCIDOS Y MULTAS */
                listaFiltrada.length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
                        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        </div>
                        <p className="text-slate-800 font-bold text-xl">¡Excelente! No hay préstamos vencidos ni multas pendientes.</p>
                        <p className="text-slate-400 text-sm mt-1">Todos los usuarios están al día con sus préstamos institucionales. Puedes revisar el historial de puntualidad en la pestaña "Reporte de Vencidos y Puntualidad".</p>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                        <th className="py-3.5 px-6">Libro</th>
                                        <th className="py-3.5 px-6">Usuario Moroso</th>
                                        <th className="py-3.5 px-6">Fecha Vencimiento</th>
                                        <th className="py-3.5 px-6">Días de Mora</th>
                                        <th className="py-3.5 px-6">Multa Calculada</th>
                                        <th className="py-3.5 px-6">Estado Multa</th>
                                        <th className="py-3.5 px-6 text-right">Gestión</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {listaFiltrada.map((p) => (
                                        <tr key={p.id_prestamo} className="hover:bg-rose-50/20 transition-colors">
                                            <td className="py-4 px-6">
                                                <p className="font-semibold text-slate-800 line-clamp-1">{p.libro_titulo}</p>
                                                <p className="text-xs text-slate-400 font-mono">ISBN: {p.libro_isbn}</p>
                                                {p.libro_ubicacion && (
                                                    <p className="text-[11px] text-indigo-600 font-medium">Ubicación: {p.libro_ubicacion}</p>
                                                )}
                                            </td>
                                            <td className="py-4 px-6">
                                                <p className="font-medium text-slate-800">{p.usuario_nombre} <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{p.usuario_tipo || 'Lector'}</span></p>
                                                <p className="text-xs text-slate-400">Doc: {p.usuario_documento}</p>
                                                <p className="text-xs text-slate-500 font-medium">{p.usuario_telefono || 'Sin celular'} · {p.usuario_email}</p>
                                            </td>
                                            <td className="py-4 px-6 font-mono text-xs text-slate-600">
                                                {formatearFecha(p.fecha_devolucion_esperada)}
                                            </td>
                                            <td className="py-4 px-6">
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                                                    🚨 {p.dias_mora} día(s)
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 font-bold text-rose-600 text-base">
                                                ${Number(p.monto_multa || 0).toLocaleString()}
                                            </td>
                                            <td className="py-4 px-6">
                                                <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${
                                                    p.multa_estado === 'Pagada'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : p.multa_estado === 'Condonada'
                                                        ? 'bg-slate-200 text-slate-700'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}>
                                                    {p.multa_estado}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => setComprobanteActivo({
                                                            tipo: 'MULTA',
                                                            folio: p.id_multa ? `MUL-${p.id_multa}` : `MOR-${p.id_prestamo}`,
                                                            personaNombre: p.usuario_nombre,
                                                            personaDocumento: p.usuario_documento,
                                                            personaContacto: p.usuario_telefono || p.usuario_email,
                                                            libroTitulo: p.libro_titulo,
                                                            libroIsbn: p.libro_isbn,
                                                            detalles: [
                                                                { etiqueta: 'Fecha Límite de Devolución', valor: String(p.fecha_devolucion_esperada).split('T')[0] },
                                                                { etiqueta: 'Días de Mora', valor: `${p.dias_mora} día(s)` },
                                                                { etiqueta: 'Tarifa Diaria', valor: `$${Number(vencidosData.tarifaDiaria || 1000).toLocaleString()}` },
                                                                { etiqueta: 'Monto de Multa', valor: `$${Number(p.monto_multa || 0).toLocaleString()}`, destacado: true },
                                                                { etiqueta: 'Estado de Multa', valor: p.multa_estado }
                                                            ]
                                                        })}
                                                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                                                        title="Imprimir comprobante de mora o pago"
                                                    >
                                                        Comprobante
                                                    </button>
                                                    {p.estado !== 'Devuelto' && (
                                                        <button
                                                            onClick={() => setPrestamoDevolver(p)}
                                                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors"
                                                            title="Recibir libro en mostrador"
                                                        >
                                                            Recibir Libro
                                                        </button>
                                                    )}

                                                    {p.id_multa && p.multa_estado === 'Pendiente' && (
                                                        <>
                                                            <button
                                                                onClick={() => handleActualizarMulta(p.id_multa, 'Pagada')}
                                                                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors"
                                                                title="Registrar cobro de multa"
                                                            >
                                                                Cobrar
                                                            </button>
                                                            <button
                                                                onClick={() => handleActualizarMulta(p.id_multa, 'Condonada')}
                                                                className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                                                                title="Exonerar multa"
                                                            >
                                                                Condonar
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )
            ) : (
                /* VISTA 2: REPORTE DETALLADO DE VENCIDOS (PERSONA + LIBRO EN MORA + PUNTUALIDAD) */
                <div className="space-y-6">
                    {/* Tarjetas de resumen del reporte */}
                    <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500 uppercase">Personas en Mora Activa</p>
                            <p className="text-2xl font-extrabold text-rose-600 mt-1">{reporteData.resumen?.personasEnMoraActiva || 0}</p>
                            <p className="text-[11px] text-slate-400 mt-1">Tienen libros vencidos sin devolver</p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500 uppercase">Histórico con Retrasos</p>
                            <p className="text-2xl font-extrabold text-amber-600 mt-1">{reporteData.resumen?.personasConHistorialMora || 0}</p>
                            <p className="text-[11px] text-slate-400 mt-1">Personas que han entregado tarde</p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500 uppercase">Personas Puntuales</p>
                            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{reporteData.resumen?.personasPuntuales || 0}</p>
                            <p className="text-[11px] text-slate-400 mt-1">100% devoluciones a tiempo</p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500 uppercase">Total Casos en Reporte</p>
                            <p className="text-2xl font-extrabold text-indigo-600 mt-1">{detalleReporteFiltrado.length}</p>
                            <p className="text-[11px] text-slate-400 mt-1">Préstamos vencidos o multados</p>
                        </div>
                    </div>

                    {/* Bloque 1 del Reporte: Detalle Persona + Información + Libro en Mora */}
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h3 className="text-base font-bold text-slate-800">1. Reporte Detallado: Persona y Libro en Mora</h3>
                                <p className="text-xs text-slate-500">Información completa de contacto de la persona, ejemplar adeudado, fechas y días de retraso.</p>
                            </div>
                            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                {detalleReporteFiltrado.length} registro(s)
                            </span>
                        </div>

                        {detalleReporteFiltrado.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 text-sm">
                                No hay préstamos vencidos o con mora que coincidan con el filtro seleccionado.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                            <th className="py-3 px-5">Persona y Datos de Contacto</th>
                                            <th className="py-3 px-5">Libro en Mora</th>
                                            <th className="py-3 px-5">Fechas del Préstamo</th>
                                            <th className="py-3 px-5">Situación / Mora</th>
                                            <th className="py-3 px-5">Multa</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {detalleReporteFiltrado.map((item) => (
                                            <tr key={item.id_prestamo} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="py-4 px-5 align-top">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-bold text-slate-800">{item.usuario_nombre}</span>
                                                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                                                            {item.usuario_tipo}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-600 mt-1">
                                                        <span className="font-semibold">Doc:</span> <span className="font-mono">{item.usuario_documento}</span> · <span className="font-semibold">Estado:</span> {item.usuario_estado}
                                                    </p>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        📞 {item.usuario_telefono || 'Sin celular'} · ✉️ {item.usuario_email}
                                                    </p>
                                                </td>
                                                <td className="py-4 px-5 align-top">
                                                    <p className="font-bold text-slate-800">{item.libro_titulo}</p>
                                                    <p className="text-xs text-slate-500 font-mono mt-0.5">ISBN: {item.libro_isbn}</p>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        {item.libro_editorial || 'Editorial N/A'} · <span className="text-indigo-600 font-medium">{item.libro_ubicacion || 'Sin ubicación'}</span>
                                                    </p>
                                                </td>
                                                <td className="py-4 px-5 align-top text-xs text-slate-600 space-y-1">
                                                    <p><span className="font-semibold">Prestado:</span> {formatearFecha(item.fecha_prestamo)}</p>
                                                    <p><span className="font-semibold text-rose-600">Límite:</span> {formatearFecha(item.fecha_devolucion_esperada)}</p>
                                                    <p><span className="font-semibold">Devuelto:</span> {item.fecha_devolucion_real ? formatearFecha(item.fecha_devolucion_real) : 'Aún sin devolver'}</p>
                                                </td>
                                                <td className="py-4 px-5 align-top space-y-1.5">
                                                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                                        item.estado === 'Vencido'
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : 'bg-slate-100 text-slate-700'
                                                    }`}>
                                                        {item.estado === 'Vencido' ? 'Sin devolver (Vencido)' : 'Devuelto con retraso'}
                                                    </span>
                                                    <div>
                                                        <span className="text-xs font-bold text-rose-600">{item.dias_mora} día(s) de atraso</span>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-5 align-top">
                                                    <p className="font-extrabold text-slate-800">${Number(item.monto_multa || 0).toLocaleString()}</p>
                                                    <span className={`inline-block mt-1 px-2 py-0.5 text-[11px] font-bold rounded-full ${
                                                        item.multa_estado === 'Pagada'
                                                            ? 'bg-emerald-100 text-emerald-800'
                                                            : item.multa_estado === 'Condonada'
                                                            ? 'bg-slate-200 text-slate-700'
                                                            : 'bg-amber-100 text-amber-800'
                                                    }`}>
                                                        {item.multa_estado}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Bloque 2 del Reporte: Historial de Cumplimiento por Persona (Quién se tarda y quién no) */}
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h3 className="text-base font-bold text-slate-800">2. Seguimiento por Persona: ¿Quién se tarda y quién cumple?</h3>
                                <p className="text-xs text-slate-500">Comparativo histórico de puntualidad por lector para identificar retrasos recurrentes.</p>
                            </div>
                            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {personasReporteFiltradas.length} lector(es)
                            </span>
                        </div>

                        {personasReporteFiltradas.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 text-sm">
                                No hay lectores con historial de préstamos que coincidan con este filtro.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                            <th className="py-3 px-5">Persona e Información</th>
                                            <th className="py-3 px-5 text-center">Préstamos</th>
                                            <th className="py-3 px-5 text-center">A Tiempo / Tarde</th>
                                            <th className="py-3 px-5">Puntualidad</th>
                                            <th className="py-3 px-5">Días Mora / Deuda</th>
                                            <th className="py-3 px-5">Clasificación</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {personasReporteFiltradas.map((persona) => (
                                            <tr key={persona.id_usuario} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="py-4 px-5">
                                                    <p className="font-bold text-slate-800">
                                                        {persona.usuario_nombre}{' '}
                                                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                                            {persona.usuario_tipo}
                                                        </span>
                                                    </p>
                                                    <p className="text-xs text-slate-500 font-mono">Doc: {persona.usuario_documento}</p>
                                                    <p className="text-xs text-slate-500">
                                                        📞 {persona.usuario_telefono || 'Sin celular'} · ✉️ {persona.usuario_email}
                                                    </p>
                                                    {persona.libros_en_mora && persona.libros_en_mora.length > 0 && (
                                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                                            {persona.libros_en_mora.map((l) => (
                                                                <span
                                                                    key={l.id_prestamo}
                                                                    className="text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200"
                                                                >
                                                                    📖 {l.libro_titulo} ({l.dias_mora}d)
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-4 px-5 text-center font-bold text-slate-700">
                                                    {persona.total_prestamos}
                                                </td>
                                                <td className="py-4 px-5 text-center text-xs">
                                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                                                        {persona.devueltos_a_tiempo} a tiempo
                                                    </span>{' '}
                                                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                                                        {persona.prestamos_con_mora} tarde
                                                    </span>
                                                </td>
                                                <td className="py-4 px-5 min-w-[140px]">
                                                    {persona.puntualidad_pct !== null ? (
                                                        <div>
                                                            <div className="flex justify-between text-xs font-bold mb-1">
                                                                <span>{persona.puntualidad_pct}%</span>
                                                            </div>
                                                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                                                <div
                                                                    className={`h-full rounded-full ${
                                                                        persona.puntualidad_pct >= 80
                                                                            ? 'bg-emerald-500'
                                                                            : persona.puntualidad_pct >= 50
                                                                            ? 'bg-amber-500'
                                                                            : 'bg-rose-500'
                                                                    }`}
                                                                    style={{ width: `${persona.puntualidad_pct}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400">Sin entregas cerradas</span>
                                                    )}
                                                </td>
                                                <td className="py-4 px-5 text-xs">
                                                    <p className="font-semibold text-slate-700">{persona.total_dias_mora} día(s) acumulados</p>
                                                    <p className={`font-bold ${persona.multa_pendiente_total > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                        Pendiente: ${Number(persona.multa_pendiente_total || 0).toLocaleString()}
                                                    </p>
                                                </td>
                                                <td className="py-4 px-5">
                                                    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border ${
                                                        persona.nivel_riesgo === 'bajo'
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : persona.nivel_riesgo === 'medio'
                                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                            : persona.nivel_riesgo === 'alto'
                                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}>
                                                        {persona.clasificacion}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal: Recibir Devolución con mora */}
            {prestamoDevolver && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md text-center">
                        <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-amber-100 text-amber-600 mb-4">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                        </div>
                        <h4 className="text-xl font-bold text-slate-800 mb-1">Recibir Devolución con Atraso</h4>
                        <p className="text-sm text-slate-600 mb-2">
                            Libro: <strong className="text-slate-800">"{prestamoDevolver.libro_titulo}"</strong>
                        </p>
                        <p className="text-sm text-slate-600 mb-4">
                            Días de atraso: <span className="font-bold text-rose-600">{prestamoDevolver.dias_mora} días</span>.
                            <br />
                            Multa generada: <strong className="text-rose-600 font-bold">${Number(prestamoDevolver.monto_multa).toLocaleString()}</strong>.
                        </p>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setPrestamoDevolver(null)}
                                className="flex-1 py-2.5 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors font-medium text-sm"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleProcesarDevolucion}
                                className="flex-1 py-2.5 rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 transition-colors font-medium text-sm shadow-md shadow-emerald-600/30"
                            >
                                Confirmar Recepción
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <ComprobanteModal comprobante={comprobanteActivo} onClose={() => setComprobanteActivo(null)} />
        </div>
    );
};

export default PrestamosVencidos;

import { useState, useEffect } from 'react';
import api from '../api/config';

const GestionReservas = ({ onPrestarDesdeReserva }) => {
    const [reservas, setReservas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filtroEstado, setFiltroEstado] = useState('Todas');
    const [searchTerm, setSearchTerm] = useState('');
    const [notificacion, setNotificacion] = useState({ visible: false, tipo: '', mensaje: '' });

    const notificar = (tipo, mensaje) => {
        setNotificacion({ visible: true, tipo, mensaje });
        setTimeout(() => setNotificacion({ visible: false, tipo: '', mensaje: '' }), 4500);
    };

    const cargarReservas = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/reservas');
            setReservas(res.data);
        } catch (error) {
            console.error('Error al cargar reservas:', error);
            notificar('error', 'No se pudieron cargar las reservas.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarReservas();
    }, []);

    const handleCambiarEstado = async (idReserva, nuevoEstado) => {
        try {
            const res = await api.put(`/api/reservas/${idReserva}/estado`, { estado: nuevoEstado });
            notificar('success', res.data.mensaje);
            cargarReservas();
        } catch (error) {
            notificar('error', error.response?.data?.error || 'Error al actualizar reserva.');
        }
    };

    const reservasFiltradas = reservas.filter((r) => {
        const coincideEstado = filtroEstado === 'Todas' || r.estado === filtroEstado;
        const q = searchTerm.toLowerCase();
        const coincideTexto = !q || (
            (r.libro_titulo && r.libro_titulo.toLowerCase().includes(q)) ||
            (r.libro_isbn && r.libro_isbn.toLowerCase().includes(q)) ||
            (r.usuario_nombre && r.usuario_nombre.toLowerCase().includes(q)) ||
            (r.usuario_documento && r.usuario_documento.toLowerCase().includes(q))
        );
        return coincideEstado && coincideTexto;
    });

    const pendientesCount = reservas.filter((r) => r.estado === 'Pendiente').length;

    return (
        <div className="w-full space-y-6">
            {notificacion.visible && (
                <div className={`p-4 rounded-xl text-white shadow-xl text-sm font-medium ${notificacion.tipo === 'success' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                    {notificacion.mensaje}
                </div>
            )}

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Cola de Reservas de Libros</h2>
                    <p className="text-slate-500 text-sm mt-1">Gestiona solicitudes de reserva cuando los ejemplares se encuentran agotados.</p>
                </div>
                <span className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-bold">
                    {pendientesCount} reserva(s) pendiente(s)
                </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                    <input
                        type="text"
                        placeholder="Buscar por libro, ISBN, lector o documento..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                    />
                </div>
                <select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm outline-none bg-white"
                >
                    <option value="Todas">Todos los estados</option>
                    <option value="Pendiente">Pendientes</option>
                    <option value="Completada">Completadas</option>
                    <option value="Cancelada">Canceladas</option>
                </select>
                <button onClick={cargarReservas} className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors" title="Actualizar">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-16">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
                </div>
            ) : reservasFiltradas.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
                    <p className="text-slate-600 font-semibold text-lg">No hay reservas registradas con estos filtros.</p>
                    <p className="text-slate-400 text-sm mt-1">Los lectores pueden reservar títulos agotados desde el módulo de Disponibilidad de Libros.</p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3.5 px-6">Libro Solicitado</th>
                                    <th className="py-3.5 px-6">Lector</th>
                                    <th className="py-3.5 px-6">Fecha Reserva</th>
                                    <th className="py-3.5 px-6">Stock Actual</th>
                                    <th className="py-3.5 px-6">Estado</th>
                                    <th className="py-3.5 px-6 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {reservasFiltradas.map((r) => (
                                    <tr key={r.id_reserva} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-4 px-6">
                                            <p className="font-bold text-slate-800">{r.libro_titulo}</p>
                                            <p className="text-xs text-slate-500">{r.libro_autor || 'Autor N/A'} · <span className="font-mono">{r.libro_isbn}</span></p>
                                            {r.observaciones && <p className="text-[11px] text-slate-400 mt-0.5">Nota: {r.observaciones}</p>}
                                        </td>
                                        <td className="py-4 px-6">
                                            <p className="font-semibold text-slate-800">{r.usuario_nombre}</p>
                                            <p className="text-xs text-slate-500 font-mono">Doc: {r.usuario_documento}</p>
                                            <p className="text-xs text-slate-400">{r.usuario_telefono || r.usuario_email}</p>
                                        </td>
                                        <td className="py-4 px-6 text-xs font-mono text-slate-600">
                                            {new Date(r.fecha_reserva).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                                r.copias_disponibles > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                            }`}>
                                                {r.copias_disponibles}/{r.copias_totales} disp.
                                            </span>
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                                r.estado === 'Pendiente'
                                                    ? 'bg-amber-100 text-amber-800'
                                                    : r.estado === 'Completada'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-slate-200 text-slate-600'
                                            }`}>
                                                {r.estado}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 text-right">
                                            {r.estado === 'Pendiente' && (
                                                <div className="flex items-center justify-end gap-2">
                                                    {onPrestarDesdeReserva && r.copias_disponibles > 0 && (
                                                        <button
                                                            onClick={() => onPrestarDesdeReserva({
                                                                id_libro: r.id_libro,
                                                                titulo: r.libro_titulo,
                                                                isbn: r.libro_isbn,
                                                                editorial: '',
                                                                ubicacion: r.libro_ubicacion,
                                                                copias_disponibles: r.copias_disponibles
                                                            })}
                                                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                                                        >
                                                            Prestar Ahora
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleCambiarEstado(r.id_reserva, 'Completada')}
                                                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                                                    >
                                                        Completar
                                                    </button>
                                                    <button
                                                        onClick={() => handleCambiarEstado(r.id_reserva, 'Cancelada')}
                                                        className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold"
                                                    >
                                                        Cancelar
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GestionReservas;

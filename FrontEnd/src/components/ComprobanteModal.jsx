const ComprobanteModal = ({ comprobante, onClose }) => {
    if (!comprobante) return null;

    const {
        tipo, // 'PRESTAMO' | 'DEVOLUCION' | 'MULTA'
        folio,
        fechaEmision,
        personaNombre,
        personaDocumento,
        personaContacto,
        libroTitulo,
        libroIsbn,
        libroAutor,
        detalles = [],
        observaciones
    } = comprobante;

    const coloresTipo = {
        PRESTAMO: 'from-blue-600 to-indigo-700',
        DEVOLUCION: 'from-emerald-600 to-teal-700',
        MULTA: 'from-amber-500 to-rose-600'
    };

    const titulosTipo = {
        PRESTAMO: 'Comprobante de Préstamo Bibliográfico',
        DEVOLUCION: 'Comprobante de Devolución de Ejemplar',
        MULTA: 'Comprobante de Multa / Pago de Mora'
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto print:bg-white print:p-0">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto border border-slate-200 print:max-h-none print:shadow-none print:border-slate-400">
                <div className={`bg-gradient-to-r ${coloresTipo[tipo] || coloresTipo.PRESTAMO} px-6 py-5 text-white flex justify-between items-start print:bg-slate-900 print:text-black`}>
                    <div>
                        <p className="text-[11px] uppercase tracking-widest opacity-85 font-semibold">Academic Library · Sistema Institucional</p>
                        <h3 className="text-lg font-bold mt-0.5">{titulosTipo[tipo] || 'Comprobante Institucional'}</h3>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-white/20 rounded-full transition-colors print:hidden"
                        title="Cerrar"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="p-6 space-y-5 text-sm">
                    <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 text-xs text-slate-500">
                        <span><strong className="text-slate-700">Folio:</strong> {folio}</span>
                        <span><strong className="text-slate-700">Fecha:</strong> {fechaEmision || new Date().toLocaleString('es-CO')}</span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1">
                        <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">Datos del Lector</p>
                        <p className="font-bold text-slate-800 text-base">{personaNombre}</p>
                        <p className="text-xs text-slate-600 font-mono">Documento: {personaDocumento}</p>
                        {personaContacto && <p className="text-xs text-slate-500">{personaContacto}</p>}
                    </div>

                    <div className="bg-indigo-50/50 rounded-xl p-4 border border-indigo-100 space-y-1">
                        <p className="text-[11px] font-bold uppercase text-indigo-500 tracking-wider">Ejemplar Bibliográfico</p>
                        <p className="font-bold text-slate-800">{libroTitulo}</p>
                        {libroAutor && <p className="text-xs text-slate-600">Autor: {libroAutor}</p>}
                        <p className="text-xs text-slate-500 font-mono">ISBN: {libroIsbn}</p>
                    </div>

                    {detalles.length > 0 && (
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                            {detalles.map((d, idx) => (
                                <div key={idx} className="flex justify-between items-center px-4 py-2.5 text-xs">
                                    <span className="text-slate-500 font-medium">{d.etiqueta}</span>
                                    <span className={`font-bold ${d.destacado ? 'text-rose-600 text-sm' : 'text-slate-800'}`}>{d.valor}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {observaciones && (
                        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                            <span className="font-semibold text-slate-700">Observaciones:</span> {observaciones}
                        </div>
                    )}

                    <div className="pt-2 flex gap-3 print:hidden">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
                        >
                            Cerrar
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center gap-2 shadow-md transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                            <span>Imprimir / PDF</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ComprobanteModal;

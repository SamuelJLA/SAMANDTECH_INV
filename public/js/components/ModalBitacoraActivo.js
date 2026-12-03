const { useState, useEffect } = window.React;

function ModalBitacoraActivo({ hardwareId, codigoActivo, onClose }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('TODOS');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchBitacora();
  }, [hardwareId]);

  const fetchBitacora = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/logs/bitacora/${hardwareId}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error cargando la bitácora del activo:", err);
    } finally {
      setLoading(false);
    }
  };

  const logsFiltrados = logs.filter(log => {
    // 1. FILTRADO POR CATEGORÍA/PESTAÑA
    const coincideFiltro = 
      filtro === 'TODOS' ? true :
      filtro === 'ASIGNACIONES' ? (log.evento_tipo === 'ASIGNACION' || log.evento_tipo === 'DESVINCULACION' || log.evento_tipo === 'INGRESO') :
      filtro === 'MODIFICACIONES' ? (log.evento_tipo === 'MODIFICACION') :
      filtro === 'MANTENIMIENTO' ? (log.evento_tipo === 'MANTENIMIENTO_SALIDA' || log.evento_tipo === 'MANTENIMIENTO_RETORNO' || log.evento_tipo === 'MANTENIMIENTO') :
      filtro === 'BAJAS' ? (log.evento_tipo === 'BAJA') : true;

    // 2. FILTRADO POR BÚSQUEDA LIBRE
    const q = searchQuery.toLowerCase().trim();
    const coincideSearch = !q || (
      (log.origen_texto && log.origen_texto.toLowerCase().includes(q)) ||
      (log.destino_texto && log.destino_texto.toLowerCase().includes(q)) ||
      (log.ejecutado_por_nombre && log.ejecutado_por_nombre.toLowerCase().includes(q)) ||
      (log.motivo_observacion && log.motivo_observacion.toLowerCase().includes(q))
    );

    return coincideFiltro && coincideSearch;
  });

  const getBadgeStyle = (tipo) => {
    switch (tipo) {
      case 'INGRESO':
        return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', icon: 'fa-box-archive' };
      case 'ASIGNACION':
        return { bg: 'bg-sky-500/10', border: 'border-sky-500/30', text: 'text-sky-400', icon: 'fa-user-check' };
      case 'DESVINCULACION':
        return { bg: 'bg-indigo-500/10', border: 'border-indigo-500/30', text: 'text-indigo-400', icon: 'fa-user-minus' };
      case 'MODIFICACION':
        return { bg: 'bg-sky-500/10', border: 'border-sky-500/30', text: 'text-sky-400', icon: 'fa-pen-to-square' };
      case 'MANTENIMIENTO':
      case 'MANTENIMIENTO_SALIDA':
      case 'MANTENIMIENTO_RETORNO':
        return { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', icon: 'fa-screwdriver-wrench' };
      case 'BAJA':
        return { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', icon: 'fa-circle-xmark' };
      default:
        return { bg: 'bg-slate-800', border: 'border-slate-700', text: 'text-slate-300', icon: 'fa-clock-rotate-left' };
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center text-lg">
              <i className="fa-solid fa-clock-rotate-left"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-sky-400">{codigoActivo}</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Trazabilidad 360°
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-100">Bitácora de Historial</h3>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold cursor-pointer">&times;</button>
        </div>

        {/* CONTROLES Y FILTROS */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Buscar en el historial (Usuario, Observación, Técnico...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
            {['TODOS', 'ASIGNACIONES', 'MODIFICACIONES', 'MANTENIMIENTO', 'BAJAS'].map(f => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`px-3 py-1 rounded-lg border transition whitespace-nowrap cursor-pointer ${
                  filtro === f 
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' 
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* TIMELINE DE EVENTOS */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {loading ? (
            <div className="text-center py-12 text-slate-500 text-xs flex items-center justify-center gap-2">
              <i className="fa-solid fa-spinner animate-spin text-amber-400 text-sm"></i>
              <span>Cargando expediente inmutable...</span>
            </div>
          ) : logsFiltrados.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
              <i className="fa-solid fa-folder-open text-2xl mb-2 text-slate-600 block"></i>
              <span>No se encontraron eventos registrados en la bitácora para este filtro.</span>
            </div>
          ) : (
            <div className="relative border-l-2 border-slate-800 ml-4 space-y-6">
              {logsFiltrados.map((log) => {
                const badge = getBadgeStyle(log.evento_tipo);
                const fecha = new Date(log.created_at).toLocaleString();

                return (
                  <div key={log.id} className="relative pl-6 group">
                    {/* PUNTO DE LA LÍNEA DE TIEMPO */}
                    <div className={`absolute -left-[17px] top-1.5 w-8 h-8 rounded-full border flex items-center justify-center text-xs shadow-lg ${badge.bg} ${badge.border} ${badge.text}`}>
                      <i className={`fa-solid ${badge.icon}`}></i>
                    </div>

                    {/* TARJETA DEL EVENTO */}
                    <div className="p-4 bg-slate-950 border border-slate-800/90 rounded-xl space-y-2 hover:border-slate-700 transition">
                      <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
                        <span className={`text-xs font-bold uppercase tracking-wider ${badge.text}`}>
                          {(log.evento_tipo || '').replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          <i className="fa-solid fa-clock mr-1"></i>{fecha}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Origen:</span>
                          <span className="font-semibold text-slate-300">{log.origen_texto || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Destino / Puesto:</span>
                          <span className="font-semibold text-slate-300">{log.destino_texto || 'N/A'}</span>
                        </div>
                      </div>

                      {log.motivo_observacion && (
                        <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 text-xs text-slate-300 font-sans">
                          <span className="text-[10px] text-amber-400 font-bold block mb-0.5">Observación / Ticket:</span>
                          {log.motivo_observacion}
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-800/40">
                        <span>Ejecutado por: <strong className="text-slate-400">{log.ejecutado_por_nombre || 'Sistema'}</strong></span>
                        <span className="font-mono text-[9px] text-slate-600">ID Log: #{log.id}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer">
            Cerrar Expediente
          </button>
        </div>

      </div>
    </div>
  );
}

window.ModalBitacoraActivo = ModalBitacoraActivo;
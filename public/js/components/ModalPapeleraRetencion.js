const { useState, useEffect } = window.React;

function ModalPapeleraRetencion({ onClose, loadAllData }) {
  const [tab, setTab] = useState('HARDWARE');
  const [data, setData] = useState({ hardware: [], usuarios: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const currentUser = JSON.parse(localStorage.getItem('itam_user') || '{}');

  useEffect(() => {
    fetchPapelera();
  }, []);

  const fetchPapelera = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/papelera');
      if (res.ok) {
        const result = await res.json();
        setData(result);
      }
    } catch (err) {
      console.error("Error al cargar la papelera:", err);
    } finally {
      setLoading(false);
    }
  };

  const calcularDiasRestantes = (fechaInicioStr) => {
    if (!fechaInicioStr) return 90;
    const fechaInicio = new Date(fechaInicioStr);
    const fechaLimite = new Date(fechaInicio.getTime() + (90 * 24 * 60 * 60 * 1000));
    const hoy = new Date();
    const diffTime = fechaLimite - hoy;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const handleRestaurar = async (id, tipo, nombreCodigo) => {
    if (!confirm(`¿Deseas restaurar a producción el registro ${nombreCodigo}?`)) return;

    try {
      const res = await fetch('/api/papelera/restaurar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          tipo,
          ejecutado_por: currentUser.nombre_completo || currentUser.sam_account_name || 'Sistema'
        })
      });

      if (res.ok) {
        await fetchPapelera();
        if (loadAllData) loadAllData(true);
      } else {
        alert("Error al restaurar el registro");
      }
    } catch (err) {
      console.error("Error restaurando:", err);
    }
  };

  const listaActual = tab === 'HARDWARE' ? data.hardware : data.usuarios;
  const listaFiltrada = listaActual.filter(item => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    if (tab === 'HARDWARE') {
      return item.codigo_activo.toLowerCase().includes(q) || item.serial.toLowerCase().includes(q) || item.modelo.toLowerCase().includes(q);
    } else {
      return item.nombre_completo.toLowerCase().includes(q) || (item.sam_account_name && item.sam_account_name.toLowerCase().includes(q));
    }
  });

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center text-lg">
              <i className="fa-solid fa-box-archive"></i>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Archivo de Retención y Egreso (90 Días)</h3>
              <p className="text-[11px] text-slate-400">Registros desincorporados en custodia temporal antes del purgado de tablas activas.</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold">&times;</button>
        </div>

        {/* CONTROLES */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setTab('HARDWARE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                tab === 'HARDWARE' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-desktop"></i>
              <span>Hardware en Baja ({data.hardware.length})</span>
            </button>

            <button
              onClick={() => setTab('USUARIOS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                tab === 'USUARIOS' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-user-xmark"></i>
              <span>Usuarios Egresados ({data.usuarios.length})</span>
            </button>
          </div>

          <input
            type="text"
            placeholder="Buscar en archivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-rose-400 min-w-[200px]"
          />
        </div>

        {/* LISTADO */}
        <div className="p-6 overflow-y-auto flex-1 space-y-3">
          {loading ? (
            <div className="text-center py-12 text-slate-500 text-xs flex items-center justify-center gap-2">
              <i className="fa-solid fa-spinner animate-spin text-rose-400"></i>
              <span>Cargando custodia temporal...</span>
            </div>
          ) : listaFiltrada.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
              <i className="fa-solid fa-box-open text-2xl mb-2 text-slate-600 block"></i>
              <span>No hay registros en el archivo para esta categoría.</span>
            </div>
          ) : (
            listaFiltrada.map(item => {
              const dias = calcularDiasRestantes(tab === 'HARDWARE' ? item.fecha_baja : item.fecha_egreso);

              return (
                <div key={item.id} className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between hover:border-slate-700 transition">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-rose-400">
                        {tab === 'HARDWARE' ? item.codigo_activo : item.sam_account_name || 'S/N'}
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        {tab === 'HARDWARE' ? `${item.tipo} - ${item.marca} ${item.modelo}` : item.nombre_completo}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-slate-500">
                      <span>
                        <i className="fa-solid fa-calendar mr-1"></i>
                        Desincorporado: {new Date(tab === 'HARDWARE' ? item.fecha_baja : item.fecha_egreso).toLocaleDateString()}
                      </span>
                      {tab === 'HARDWARE' && <span>S/N: <strong className="font-mono text-slate-400">{item.serial}</strong></span>}
                      {tab === 'USUARIOS' && <span>Cargo: <strong className="text-slate-400">{item.cargo || 'N/A'}</strong></span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* INSIGNIA DE DÍAS RESTANTES */}
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block">Retención:</span>
                      <span className={`font-mono text-xs font-bold ${dias < 15 ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`}>
                        {dias} días rest.
                      </span>
                    </div>

                    {/* BOTÓN RESTAURAR */}
                    <button
                      onClick={() => handleRestaurar(item.id, tab, tab === 'HARDWARE' ? item.codigo_activo : item.nombre_completo)}
                      className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                      title="Restaurar este elemento a los registros activos"
                    >
                      <i className="fa-solid fa-rotate-left"></i>
                      <span>Restaurar</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition">
            Cerrar Archivo
          </button>
        </div>

      </div>
    </div>
  );
}

window.ModalPapeleraRetencion = ModalPapeleraRetencion;
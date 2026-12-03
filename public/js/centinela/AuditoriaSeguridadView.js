function AuditoriaSeguridadView() {
  const [logs, setLogs] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [pagination, setPagination] = React.useState({ totalLogs: 0, totalPages: 1, currentPage: 1 });
  
  // Filtros
  const [categoria, setCategoria] = React.useState('TODAS');
  const [subcategoria, setSubcategoria] = React.useState('TODAS');
  const [busqueda, setBusqueda] = React.useState('');
  const [fecha, setFecha] = React.useState('');

  // Modal para ver JSON/Detalles
  const [selectedLog, setSelectedLog] = React.useState(null);

  const fetchLogs = React.useCallback(async (page = 1) => {
    setLoading(true);
    try {
      let queryParams = new URLSearchParams({
        page: page.toString(),
        limit: '15'
      });

      if (categoria !== 'TODAS') queryParams.append('categoria', categoria);
      if (subcategoria !== 'TODAS') queryParams.append('subcategoria', subcategoria);
      if (fecha) queryParams.append('fecha', fecha);

      // Obtener el usuario activo desde localStorage
      const userStr = localStorage.getItem('itam_user');
      const user = userStr ? JSON.parse(userStr) : null;
      
      const headers = {};
      if (user && user.username) {
        headers['x-user-name'] = user.username;
        headers['x-user-rol'] = user.rol || 'ADMIN';
      }

      const res = await fetch(`/api/logs/sistema?${queryParams.toString()}`, { headers });
      if (!res.ok) throw new Error('Error al consultar logs de seguridad');
      
      const data = await res.json();
      setLogs(data.logs || []);
      setPagination(data.pagination || { totalLogs: 0, totalPages: 1, currentPage: page });
    } catch (err) {
      console.error('Error cargando auditoría de seguridad:', err);
    } finally {
      setLoading(false);
    }
  }, [categoria, subcategoria, fecha]);

  React.useEffect(() => {
    fetchLogs(1);
  }, [fetchLogs]);

  // Filtrado rápido por búsqueda de texto
  const logsFiltrados = React.useMemo(() => {
    if (!busqueda.trim()) return logs;
    const term = busqueda.toLowerCase();
    return logs.filter(l => 
      (l.usuario_nombre && l.usuario_nombre.toLowerCase().includes(term)) ||
      (l.modulo && l.modulo.toLowerCase().includes(term)) ||
      (l.accion && l.accion.toLowerCase().includes(term)) ||
      (l.descripcion && l.descripcion.toLowerCase().includes(term)) ||
      (l.ip_address && l.ip_address.includes(term))
    );
  }, [logs, busqueda]);

  const getBadgeColor = (subcat) => {
    const val = (subcat || '').toUpperCase();
    if (val.includes('ERROR') || val.includes('FAILED') || val.includes('CRITICAL')) return 'bg-red-500/20 text-red-400 border-red-500/30';
    if (val.includes('WARN') || val.includes('AJUSTE')) return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    if (val.includes('INFO') || val.includes('SUCCESS') || val.includes('OK')) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
  };

  return (
    <div className="p-6 space-y-6 text-slate-100 font-sans">
      
      {/* HEADER PRINCIPAL */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              🛡
            </span>
            Auditoría de Seguridad & Telemetría UI
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Registro de trazabilidad inmutable, eventos de sistema y logs transmitidos desde la consola Frontend a Centinela.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchLogs(pagination.currentPage)}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-sm transition flex items-center gap-2 border border-slate-700 cursor-pointer"
          >
            🔄 Actualizar
          </button>

          {/* 👈 SE ELIMINÓ EL BOTÓN "Purgar >90d" DE AQUÍ */}
        </div>
      </div>

      {/* METRICAS RÁPIDAS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Logs Registrados</p>
          <p className="text-2xl font-bold text-white mt-1">{pagination.totalLogs}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Página Actual</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">{pagination.currentPage} / {pagination.totalPages}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Origen Frontend UI</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {logs.filter(l => (l.modulo || '').toUpperCase().includes('UI') || (l.modulo || '').toUpperCase().includes('FRONTEND')).length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Alertas / Advertencias</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {logs.filter(l => (l.accion || '').toUpperCase().includes('WARN') || (l.accion || '').toUpperCase().includes('ERROR')).length}
          </p>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
      <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Buscar por IP, Usuario o Acción</label>
          <input
            type="text"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Escribe para buscar..."
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Módulo / Categoría</label>
          {/* Selector de Categorías en Español */}
        <select
        value={categoria}
        onChange={e => setCategoria(e.target.value)}
        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
        >
        <option value="TODAS">Todas las categorías</option>
        <option value="UI_FRONTEND">Consola UI / Navegador</option>
        <option value="HARDWARE">Equipos y Activos</option>
        <option value="USUARIOS_APP">Usuarios del Sistema</option>
        <option value="DEPARTAMENTOS">Departamentos</option>
        <option value="CROQUIS">Croquis y Puestos</option>
        <option value="AUTH">Inicios de Sesión</option>
        </select>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Filtrar Fecha</label>
          <input
            type="date"
            value={fecha}
            onChange={e => setFecha(e.target.value)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-end h-full pt-5">
          <button
            onClick={() => { setCategoria('TODAS'); setSubcategoria('TODAS'); setBusqueda(''); setFecha(''); }}
            className="w-full px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm transition"
          >
            Limpiar Filtros
          </button>
        </div>
      </div>

      {/* TABLA DE LOGS */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Módulo</th>
                <th className="px-4 py-3">Acción / Nivel</th>
                <th className="px-4 py-3">Descripción / Evento</th>
                <th className="px-4 py-3">IP Origen</th>
                <th className="px-4 py-3 text-right">Detalles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500">
                    Cargando eventos de seguridad...
                  </td>
                </tr>
              ) : logsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500">
                    No se encontraron registros de auditoría.
                  </td>
                </tr>
              ) : (
                logsFiltrados.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-400">
                      {item.fecha_hora || item.created_at || 'N/A'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-200">
                    {item.usuario_nombre && item.usuario_nombre !== 'undefined' && item.usuario_nombre !== 'null'
                        ? item.usuario_nombre
                        : 'Usuario No Identificado'}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {item.rol || 'AUDITOR'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-indigo-300">
                      {item.modulo || item.categoria || 'SISTEMA'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${getBadgeColor(item.accion || item.subcategoria)}`}>
                        {item.accion || item.subcategoria || 'EVENTO'}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-300" title={item.descripcion}>
                      {item.descripcion || item.detalles || '-'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {item.ip_address || item.ip_origen || '127.0.0.1'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedLog(item)}
                        className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 rounded border border-indigo-500/30 text-xs transition"
                      >
                        Ver JSON
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINACIÓN */}
        <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Mostrando página {pagination.currentPage} de {pagination.totalPages}</span>
          <div className="flex gap-2">
            <button
              disabled={pagination.currentPage <= 1}
              onClick={() => fetchLogs(pagination.currentPage - 1)}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded text-slate-200"
            >
              Anterior
            </button>
            <button
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => fetchLogs(pagination.currentPage + 1)}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded text-slate-200"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {/* MODAL INSPECTOR DE DETALLES/JSON */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>🔍</span> Inspección de Evento #{selectedLog.id}
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-950 p-3 rounded-lg border border-slate-800/80">
              <div><span className="text-slate-500">Usuario:</span> <strong className="text-slate-200">{selectedLog.usuario_nombre}</strong></div>
              <div><span className="text-slate-500">IP Origen:</span> <strong className="text-indigo-400 font-mono">{selectedLog.ip_address || selectedLog.ip_origen}</strong></div>
              <div><span className="text-slate-500">Módulo:</span> <strong className="text-slate-200">{selectedLog.modulo}</strong></div>
              <div><span className="text-slate-500">Acción:</span> <strong className="text-slate-200">{selectedLog.accion}</strong></div>
              <div className="col-span-2"><span className="text-slate-500">Fecha:</span> <strong className="text-slate-300">{selectedLog.fecha_hora || selectedLog.created_at}</strong></div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Payload / Detalles Técnicos (JSON):</label>
              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs font-mono text-emerald-400 overflow-x-auto max-h-60 leading-relaxed">
                {(() => {
                  try {
                    const parsed = typeof selectedLog.descripcion === 'string' && selectedLog.descripcion.startsWith('{')
                      ? JSON.parse(selectedLog.descripcion)
                      : selectedLog.descripcion;
                    return JSON.stringify(parsed, null, 2);
                  } catch (e) {
                    return selectedLog.descripcion || selectedLog.detalles || 'Sin detalles';
                  }
                })()}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition"
              >
                Cerrar Inspector
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

window.AuditoriaSeguridadView = AuditoriaSeguridadView;
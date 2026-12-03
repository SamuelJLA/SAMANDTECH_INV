const { useState, useMemo, useEffect } = window.React;

window.CentinelaView = function CentinelaView({ currentUser, onBack }) {
  const [currentSection, setCurrentSection] = useState('noc'); // 'noc' | 'rbac' | 'audit' | 'salud'
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [agenteSeleccionado, setAgenteSeleccionado] = useState(null);
  
  // ESTADO DE TEMA (DARK / LIGHT)
  const [isDarkMode, setIsDarkMode] = useState(true);

  // ESTADO DE FILTROS AVANZADOS (POPOVER)
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({
    statusOnline: 'TODOS',      // 'TODOS' | 'ONLINE' | 'OFFLINE'
    uptimeDias: 'TODOS',        // 'TODOS' | 'MAS_3_DIAS' | 'MAS_7_DIAS'
    tieneBSOD: 'TODOS',         // 'TODOS' | 'CON_BSOD' | 'SIN_BSOD'
    updatesPendientes: 'TODOS', // 'TODOS' | 'CON_UPDATES' | 'AL_DIA'
    cumplimientoEDR: 'TODOS'    // 'TODOS' | 'SOLO_ALERTAS'
  });

  // ESTADO REAL DE AGENTES Y CARGA DESDE BACKEND
  const [agentesList, setAgentesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Carga de telemetría desde Node.js/SQLite
  const fetchAgentesNOC = async () => {
    try {
      const res = await fetch('/api/centinela/agentes');
      if (res.ok) {
        const data = await res.json();
        setAgentesList(data);
      }
    } catch (err) {
      console.error("❌ Error cargando telemetría NOC:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgentesNOC();
    const interval = setInterval(fetchAgentesNOC, 10000);
    return () => clearInterval(interval);
  }, []);

  // Métricas para las tarjetas KPI superiores
  const kpis = useMemo(() => {
    const total = agentesList.length;
    const online = agentesList.filter(a => a.status_online === true).length;
    const edrFallando = agentesList.filter(a => 
      a.edr_status !== 'RUNNING' || 
      a.firewall_status === false || 
      (Array.isArray(a.procesos_no_autorizados) && a.procesos_no_autorizados.length > 0)
    ).length;
    const bsodCount = agentesList.filter(a => a.bsod_reciente !== null).length;
    const updatesCount = agentesList.filter(a => a.updates_pendientes > 0).length;

    return { total, online, edrFallando, bsodCount, updatesCount };
  }, [agentesList]);

  // Contar cuántos filtros personalizados están activos
  const totalFiltrosActivos = useMemo(() => {
    let count = 0;
    if (filtrosAvanzados.statusOnline !== 'TODOS') count++;
    if (filtrosAvanzados.uptimeDias !== 'TODOS') count++;
    if (filtrosAvanzados.tieneBSOD !== 'TODOS') count++;
    if (filtrosAvanzados.updatesPendientes !== 'TODOS') count++;
    if (filtrosAvanzados.cumplimientoEDR !== 'TODOS') count++;
    return count;
  }, [filtrosAvanzados]);

  // Resetear todos los filtros avanzados
  const resetFiltrosAvanzados = () => {
    setFiltrosAvanzados({
      statusOnline: 'TODOS',
      uptimeDias: 'TODOS',
      tieneBSOD: 'TODOS',
      updatesPendientes: 'TODOS',
      cumplimientoEDR: 'TODOS'
    });
  };

  // FILTRADO MULTI-CRITERIO DINÁMICO
  const agentesFiltrados = useMemo(() => {
    return agentesList.filter(ag => {
      // 1. Buscador global por texto
      const q = searchTerm.toLowerCase().trim();
      const coincideBusqueda = !q || (
        (ag.hostname && ag.hostname.toLowerCase().includes(q)) ||
        (ag.ip_local && ag.ip_local.toLowerCase().includes(q)) ||
        (ag.usuario_activo && ag.usuario_activo.toLowerCase().includes(q))
      );
      if (!coincideBusqueda) return false;

      // 2. Filtros de Botones KPI
      if (filtroEstatus === 'ALERTAS') {
        const tieneFalla = ag.edr_status !== 'RUNNING' || !ag.firewall_status || (Array.isArray(ag.procesos_no_autorizados) && ag.procesos_no_autorizados.length > 0);
        if (!tieneFalla) return false;
      }
      if (filtroEstatus === 'BSOD' && !ag.bsod_reciente) return false;
      if (filtroEstatus === 'EDR_STOP' && ag.edr_status === 'RUNNING') return false;
      if (filtroEstatus === 'UPDATES') return ag.updates_pendientes > 0;

      // 3. Filtros Avanzados Personalizados
      if (filtrosAvanzados.statusOnline === 'ONLINE' && !ag.status_online) return false;
      if (filtrosAvanzados.statusOnline === 'OFFLINE' && ag.status_online) return false;

      // Extraer días de Uptime (ej: "5d, 20h" -> 5)
      const matchDias = ag.uptime ? ag.uptime.match(/(\d+)d/) : null;
      const dias = matchDias ? parseInt(matchDias[1], 10) : 0;
      if (filtrosAvanzados.uptimeDias === 'MAS_3_DIAS' && dias < 3) return false;
      if (filtrosAvanzados.uptimeDias === 'MAS_7_DIAS' && dias < 7) return false;

      if (filtrosAvanzados.tieneBSOD === 'CON_BSOD' && !ag.bsod_reciente) return false;
      if (filtrosAvanzados.tieneBSOD === 'SIN_BSOD' && ag.bsod_reciente) return false;

      if (filtrosAvanzados.updatesPendientes === 'CON_UPDATES' && ag.updates_pendientes <= 0) return false;
      if (filtrosAvanzados.updatesPendientes === 'AL_DIA' && ag.updates_pendientes > 0) return false;

      if (filtrosAvanzados.cumplimientoEDR === 'SOLO_ALERTAS') {
        const edrOk = ag.edr_status === 'RUNNING' && ag.firewall_status;
        if (edrOk) return false;
      }

      return true;
    });
  }, [agentesList, filtroEstatus, searchTerm, filtrosAvanzados]);

  // CLASES DINÁMICAS SEGÚN TEMA
  const themeClasses = {
    bgApp: isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-800',
    sidebar: isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm',
    header: isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/80 border-slate-200 shadow-sm',
    card: isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm',
    innerBox: isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200',
    tableHeader: isDarkMode ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200',
    tableRowHover: isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50',
    textPrimary: isDarkMode ? 'text-slate-100' : 'text-slate-900',
    textSecondary: isDarkMode ? 'text-slate-400' : 'text-slate-500',
    border: isDarkMode ? 'border-slate-800' : 'border-slate-200'
  };

  return (
    <div className={`flex h-screen font-sans overflow-hidden transition-colors duration-200 ${themeClasses.bgApp}`}>
      
      {/* SIDEBAR RESTRUCTURADO */}
      <aside className={`w-64 border-r flex flex-col justify-between shrink-0 ${themeClasses.sidebar}`}>
        <div>
          <div className={`p-5 border-b flex items-center justify-between ${themeClasses.border}`}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-black text-xl shadow-lg shadow-emerald-500/20">
                <i className="fa-solid fa-user-shield"></i>
              </div>
              <div>
                <h1 className={`font-extrabold text-base leading-none tracking-wider ${themeClasses.textPrimary}`}>CENTINELA</h1>
                <span className="text-[10px] text-emerald-400 font-mono font-bold tracking-widest uppercase">CONSOLA ADMIN</span>
              </div>
            </div>

            <button onClick={onBack} title="Volver al Hub Principal" className={`p-2 rounded-lg transition text-xs cursor-pointer ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}>
              <i className="fa-solid fa-house"></i>
            </button>
          </div>

          {/* SECCIONES OPERATIVAS */}
          <nav className="p-3 space-y-1 text-xs font-semibold">
            <p className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Mando y Observabilidad</p>

            <button
              onClick={() => setCurrentSection('noc')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${currentSection === 'noc' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : `${themeClasses.textSecondary} hover:bg-slate-800/40`}`}
            >
              <i className="fa-solid fa-network-wired w-4 text-center"></i>
              <span>Vista General NOC</span>
            </button>

            <button
              onClick={() => setCurrentSection('audit')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${currentSection === 'audit' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : `${themeClasses.textSecondary} hover:bg-slate-800/40`}`}
            >
              <i className="fa-solid fa-shield-cat w-4 text-center"></i>
              <span>Auditoría de Seguridad</span>
            </button>

            <button
              onClick={() => setCurrentSection('salud')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${currentSection === 'salud' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : `${themeClasses.textSecondary} hover:bg-slate-800/40`}`}
            >
              <i className="fa-solid fa-server w-4 text-center"></i>
              <span>Salud BD y Servidor</span>
            </button>
          </nav>
        </div>

        {/* SECCIÓN INFERIOR: CONFIGURACIÓN Y PERMISOS RBAC */}
        <div className={`p-3 border-t space-y-2 ${themeClasses.border}`}>
          <button
            onClick={() => setCurrentSection('rbac')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition ${currentSection === 'rbac' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : `${themeClasses.textSecondary} hover:bg-slate-800/40`}`}
          >
            <i className="fa-solid fa-gear text-sm"></i>
            <span>Matriz RBAC y Permisos</span>
          </button>

          <div className={`flex items-center gap-2.5 p-2 rounded-xl border ${themeClasses.innerBox}`}>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold text-xs shrink-0">
              <i className="fa-solid fa-lock text-[10px]"></i>
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-[11px] font-bold truncate ${themeClasses.textPrimary}`}>{currentUser?.nombre || 'Samuel Lopez'}</p>
              <span className="text-[9px] text-emerald-400 font-mono font-semibold block uppercase">SUPERADMIN</span>
            </div>
          </div>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* HEADER TOP BAR CON TEMA CLARO/OSCURO */}
        <header className={`h-14 border-b backdrop-blur px-6 flex items-center justify-between shrink-0 ${themeClasses.header}`}>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className={themeClasses.textSecondary}>CONSOLA CENTINELA //</span>
            <span className={`font-bold uppercase ${themeClasses.textPrimary}`}>{currentSection} OVERVIEW</span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            
            {/* BOTÓN CONMUTADOR DE TEMA CLARO / OSCURO */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              title={isDarkMode ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 font-semibold transition cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-800 text-amber-400 border-slate-700 hover:bg-slate-700' 
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 shadow-sm'
              }`}
            >
              <i className={`fa-solid ${isDarkMode ? 'fa-sun text-amber-400' : 'fa-moon text-indigo-500'}`}></i>
              <span className="text-[11px] font-sans">{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
            </button>

            <span className={`px-2.5 py-1 rounded-lg border text-emerald-400 ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
              BD DUAL: ONLINE
            </span>
            <span className={`px-2.5 py-1 rounded-lg border text-sky-400 ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-sky-50 border-sky-200 text-sky-700'}`}>
              ENTORNO: LOCAL NET
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* VISTA GENERAL NOC */}
          {currentSection === 'noc' && (
            <>
              {/* TARJETAS KPI SUPERIORES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* KPI 1: AGENTES ONLINE */}
                <div 
                  onClick={() => setFiltroEstatus('TODOS')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${themeClasses.card} ${filtroEstatus === 'TODOS' ? 'border-emerald-500/60 ring-1 ring-emerald-500/30' : 'hover:border-slate-700'}`}
                >
                  <div className={`flex justify-between items-center text-xs font-bold uppercase tracking-wider mb-1 ${themeClasses.textSecondary}`}>
                    <span>Agentes Instalados</span>
                    <i className="fa-solid fa-desktop text-emerald-400 text-base"></i>
                  </div>
                  <div className={`text-2xl font-black font-mono ${themeClasses.textPrimary}`}>
                    {kpis.online} <span className="text-xs text-slate-500 font-sans">/ {kpis.total} Online</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 block mt-1">100% Cobertura LAN activos</span>
                </div>

                {/* KPI 2: ALERTAS DE EDR Y FIREWALL */}
                <div 
                  onClick={() => setFiltroEstatus('ALERTAS')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${themeClasses.card} ${filtroEstatus === 'ALERTAS' ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'hover:border-slate-700'}`}
                >
                  <div className={`flex justify-between items-center text-xs font-bold uppercase tracking-wider mb-1 ${themeClasses.textSecondary}`}>
                    <span>Fallas Cumplimiento</span>
                    <i className="fa-solid fa-shield-virus text-rose-400 text-base"></i>
                  </div>
                  <div className="text-2xl font-black text-rose-400 font-mono">
                    {kpis.edrFallando} <span className="text-xs text-slate-500 font-sans">Equipos</span>
                  </div>
                  <span className="text-[10px] text-rose-300/80 block mt-1">EDR detenido o Firewall OFF</span>
                </div>

                {/* KPI 3: PANTALLAZOS AZULES (BSOD) */}
                <div 
                  onClick={() => setFiltroEstatus('BSOD')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${themeClasses.card} ${filtroEstatus === 'BSOD' ? 'border-amber-500/60 ring-1 ring-amber-500/30' : 'hover:border-slate-700'}`}
                >
                  <div className={`flex justify-between items-center text-xs font-bold uppercase tracking-wider mb-1 ${themeClasses.textSecondary}`}>
                    <span>Pantallazos Azules (BSOD)</span>
                    <i className="fa-solid fa-triangle-exclamation text-amber-400 text-base"></i>
                  </div>
                  <div className="text-2xl font-black text-amber-400 font-mono">
                    {kpis.bsodCount} <span className="text-xs text-slate-500 font-sans">Recientes</span>
                  </div>
                  <span className="text-[10px] text-amber-300/80 block mt-1">Minidumps o cierres forzados</span>
                </div>

                {/* KPI 4: WINDOWS UPDATES PENDIENTES (AHORA CLICABLE) */}
                <div 
                  onClick={() => setFiltroEstatus('UPDATES')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${themeClasses.card} ${filtroEstatus === 'UPDATES' ? 'border-sky-500/60 ring-1 ring-sky-500/30' : 'hover:border-slate-700'}`}
                >
                  <div className={`flex justify-between items-center text-xs font-bold uppercase tracking-wider mb-1 ${themeClasses.textSecondary}`}>
                    <span>Updates Pendientes</span>
                    <i className="fa-solid fa-arrows-rotate text-sky-400 text-base"></i>
                  </div>
                  <div className={`text-2xl font-black font-mono ${themeClasses.textPrimary}`}>
                    {kpis.updatesCount} <span className="text-xs text-slate-500 font-sans">Equipos</span>
                  </div>
                  <span className="text-[10px] text-sky-400 block mt-1">Clic para filtrar equipos con parches</span>
                </div>

              </div>

              {/* BARRA DE BÚSQUEDA Y FILTROS PERSONALIZADOS */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  
                  {/* INPUT DE BÚSQUEDA GLOBAL */}
                  <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 w-72 focus-within:border-emerald-400 transition ${themeClasses.innerBox}`}>
                    <i className="fa-solid fa-magnifying-glass text-slate-500 text-xs"></i>
                    <input
                      type="text"
                      placeholder="Buscar por Host, IP o Usuario..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className={`bg-transparent text-xs focus:outline-none w-full ${themeClasses.textPrimary}`}
                    />
                    {searchTerm && (
                      <button onClick={() => setSearchTerm('')} className="text-slate-500 hover:text-slate-300 text-xs">
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>

                  {/* BOTÓN FILTROS AVANZADOS */}
                  <div className="relative">
                    <button
                      onClick={() => setShowFilterModal(!showFilterModal)}
                      className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition cursor-pointer ${
                        totalFiltrosActivos > 0 
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' 
                          : isDarkMode ? 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <i className="fa-solid fa-filter text-emerald-400"></i>
                      <span>Filtros Personalizados</span>
                      {totalFiltrosActivos > 0 && (
                        <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px] flex items-center justify-center">
                          {totalFiltrosActivos}
                        </span>
                      )}
                    </button>

                    {/* POPOVER / MODAL DE FILTROS AVANZADOS */}
                    {showFilterModal && (
                      <div className={`absolute left-0 mt-2 w-80 rounded-2xl border p-4 shadow-2xl z-50 space-y-4 animate-fade-in ${themeClasses.card}`}>
                        <div className={`flex items-center justify-between border-b pb-2 ${themeClasses.border}`}>
                          <span className={`font-bold text-xs flex items-center gap-2 ${themeClasses.textPrimary}`}>
                            <i className="fa-solid fa-sliders text-emerald-400"></i>
                            Filtros Personalizados
                          </span>
                          {totalFiltrosActivos > 0 && (
                            <button onClick={resetFiltrosAvanzados} className="text-[10px] text-rose-400 hover:underline font-semibold">
                              Limpiar Filtros
                            </button>
                          )}
                        </div>

                        <div className="space-y-3 text-xs">
                          {/* FILTRO 1: ESTATUS ONLINE */}
                          <div>
                            <label className={`block font-bold text-[10px] uppercase mb-1 ${themeClasses.textSecondary}`}>Estatus de Conexión</label>
                            <select
                              value={filtrosAvanzados.statusOnline}
                              onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, statusOnline: e.target.value})}
                              className={`w-full p-2 rounded-lg border text-xs focus:outline-none ${themeClasses.innerBox} ${themeClasses.textPrimary}`}
                            >
                              <option value="TODOS">Todos los equipos</option>
                              <option value="ONLINE">🟢 Solo Online</option>
                              <option value="OFFLINE">🔴 Solo Offline</option>
                            </select>
                          </div>

                          {/* FILTRO 2: DIAS DE UPTIME */}
                          <div>
                            <label className={`block font-bold text-[10px] uppercase mb-1 ${themeClasses.textSecondary}`}>Tiempo Encendido (Uptime)</label>
                            <select
                              value={filtrosAvanzados.uptimeDias}
                              onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, uptimeDias: e.target.value})}
                              className={`w-full p-2 rounded-lg border text-xs focus:outline-none ${themeClasses.innerBox} ${themeClasses.textPrimary}`}
                            >
                              <option value="TODOS">Cualquier Uptime</option>
                              <option value="MAS_3_DIAS">⏱️ Más de 3 días sin reiniciar</option>
                              <option value="MAS_7_DIAS">⚠️ Más de 7 días sin reiniciar</option>
                            </select>
                          </div>

                          {/* FILTRO 3: DIAGNÓSTICO BSOD */}
                          <div>
                            <label className={`block font-bold text-[10px] uppercase mb-1 ${themeClasses.textSecondary}`}>Pantallazo Azul (BSOD)</label>
                            <select
                              value={filtrosAvanzados.tieneBSOD}
                              onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, tieneBSOD: e.target.value})}
                              className={`w-full p-2 rounded-lg border text-xs focus:outline-none ${themeClasses.innerBox} ${themeClasses.textPrimary}`}
                            >
                              <option value="TODOS">Todos</option>
                              <option value="CON_BSOD">⚠️ Con BSOD reciente</option>
                              <option value="SIN_BSOD">✅ Sin Pantallazo Azul</option>
                            </select>
                          </div>

                          {/* FILTRO 4: WINDOWS UPDATES */}
                          <div>
                            <label className={`block font-bold text-[10px] uppercase mb-1 ${themeClasses.textSecondary}`}>Windows Updates</label>
                            <select
                              value={filtrosAvanzados.updatesPendientes}
                              onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, updatesPendientes: e.target.value})}
                              className={`w-full p-2 rounded-lg border text-xs focus:outline-none ${themeClasses.innerBox} ${themeClasses.textPrimary}`}
                            >
                              <option value="TODOS">Todos</option>
                              <option value="CON_UPDATES">🔄 Con Parches Pendientes</option>
                              <option value="AL_DIA">✅ Al día</option>
                            </select>
                          </div>

                          {/* FILTRO 5: ALERTAS CUMPLIMIENTO */}
                          <div>
                            <label className={`block font-bold text-[10px] uppercase mb-1 ${themeClasses.textSecondary}`}>Seguridad y Cumplimiento</label>
                            <select
                              value={filtrosAvanzados.cumplimientoEDR}
                              onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, cumplimientoEDR: e.target.value})}
                              className={`w-full p-2 rounded-lg border text-xs focus:outline-none ${themeClasses.innerBox} ${themeClasses.textPrimary}`}
                            >
                              <option value="TODOS">Todos</option>
                              <option value="SOLO_ALERTAS">🛡️ Solo con EDR o Firewall detenido</option>
                            </select>
                          </div>
                        </div>

                        <div className="pt-2 border-t flex justify-end">
                          <button
                            onClick={() => setShowFilterModal(false)}
                            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs"
                          >
                            Aplicar Filtros
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                </div>

                {/* RESULTADOS DE LA BÚSQUEDA */}
                <div className={`text-xs font-mono font-semibold ${themeClasses.textSecondary}`}>
                  Mostrando <span className={`font-bold ${themeClasses.textPrimary}`}>{agentesFiltrados.length}</span> de {agentesList.length} agentes
                </div>
              </div>

              {/* TABLA PRINCIPAL DE TELEMETRÍA DE AGENTES CENTINELA */}
              <div className={`p-5 rounded-2xl border shadow-xl space-y-4 ${themeClasses.card}`}>
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h3 className={`text-sm font-bold flex items-center gap-2 ${themeClasses.textPrimary}`}>
                      <i className="fa-solid fa-list-check text-emerald-400"></i>
                      <span>Telemetría de Endpoints en Tiempo Real</span>
                    </h3>
                    <p className={`text-xs ${themeClasses.textSecondary}`}>Auditoría continua de agentes de seguridad y salud del SO</p>
                  </div>

                  {/* FILTROS RÁPIDOS DE TABLA */}
                  <div className={`flex items-center gap-1.5 text-xs p-1 rounded-xl border ${themeClasses.innerBox}`}>
                    <button 
                      onClick={() => setFiltroEstatus('TODOS')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${filtroEstatus === 'TODOS' ? 'bg-slate-800 text-slate-100' : themeClasses.textSecondary}`}
                    >
                      Todos
                    </button>
                    <button 
                      onClick={() => setFiltroEstatus('ALERTAS')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${filtroEstatus === 'ALERTAS' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : themeClasses.textSecondary}`}
                    >
                      Alertas Salud
                    </button>
                    <button 
                      onClick={() => setFiltroEstatus('BSOD')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${filtroEstatus === 'BSOD' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : themeClasses.textSecondary}`}
                    >
                      BSOD
                    </button>
                    <button 
                      onClick={() => setFiltroEstatus('UPDATES')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${filtroEstatus === 'UPDATES' ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30' : themeClasses.textSecondary}`}
                    >
                      Updates
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className={`text-[10px] uppercase border-b font-mono tracking-wider ${themeClasses.tableHeader}`}>
                      <tr>
                        <th className="p-3">Endpoint / IP</th>
                        <th className="p-3">Sesión Activa</th>
                        <th className="p-2 text-center">
                          <div className={`grid grid-cols-3 gap-1 p-1 rounded-lg border text-[10px] ${themeClasses.innerBox}`}>
                            <span className="font-bold">CPU</span>
                            <span className="font-bold border-x px-1 border-slate-700/50">RAM</span>
                            <span className="font-bold">DISCO C:</span>
                          </div>
                        </th>
                        <th className="p-3 text-center">Status EDR</th>
                        <th className="p-3 text-center">Firewall</th>
                        <th className="p-3 text-center">Soft. No Autorizado</th>
                        <th className="p-3 text-center">BSOD / Eventos</th>
                        <th className="p-3 text-center">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y font-medium ${isDarkMode ? 'divide-slate-800/60' : 'divide-slate-200'}`}>
                      {loading && agentesList.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="p-8 text-center text-slate-500 font-mono">
                            <i className="fa-solid fa-circle-notch animate-spin text-emerald-400 text-lg block mb-2"></i>
                            <span>Consultando consola de agentes Centinela...</span>
                          </td>
                        </tr>
                      ) : agentesFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="p-8 text-center text-slate-500 font-mono">
                            <i className="fa-solid fa-desktop-slash text-slate-600 text-xl block mb-2"></i>
                            <span>No hay agentes que coincidan con la búsqueda o filtros aplicados.</span>
                          </td>
                        </tr>
                      ) : (
                        agentesFiltrados.map(ag => (
                          <tr key={ag.id} className={`transition ${themeClasses.tableRowHover}`}>
                            
                            {/* ENDPOINT E IP */}
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${ag.status_online ? 'bg-emerald-400 shadow-sm shadow-emerald-500/50' : 'bg-slate-600'}`}></span>
                                <div>
                                  <span className={`font-bold block font-mono ${themeClasses.textPrimary}`}>{ag.hostname}</span>
                                  <span className={`text-[10px] font-mono ${themeClasses.textSecondary}`}>{ag.ip_local} • {ag.uptime}</span>
                                </div>
                              </div>
                            </td>

                            {/* SESIÓN ACTIVA */}
                            <td className={`p-3 font-mono ${themeClasses.textPrimary}`}>
                              <i className="fa-solid fa-user text-slate-500 mr-1.5 text-[10px]"></i>
                              <span>{ag.usuario_activo}</span>
                            </td>

                            {/* CELDA DE RECURSOS TIPO CELDAS DE EXCEL */}
                            <td className="p-3">
                              <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border font-mono text-center ${themeClasses.innerBox}`}>
                                  
                                  {/* CELDA CPU */}
                                  <div className={`py-1 px-1.5 rounded-lg border flex flex-col justify-center ${themeClasses.card}`}>
                                    <span className={`text-xs font-bold ${
                                      ag.cpu_usage > 85 ? 'text-rose-400' : ag.cpu_usage > 65 ? 'text-amber-400' : themeClasses.textPrimary
                                    }`}>
                                      {ag.cpu_usage}%
                                    </span>
                                  </div>

                                  {/* CELDA RAM */}
                                  <div className={`py-1 px-1.5 rounded-lg border flex flex-col justify-center ${themeClasses.card}`}>
                                    <span className={`text-xs font-bold ${
                                      ag.ram_usage > 85 ? 'text-rose-400' : ag.ram_usage > 70 ? 'text-amber-400' : themeClasses.textPrimary
                                    }`}>
                                      {ag.ram_usage}%
                                    </span>
                                  </div>

                                  {/* CELDA DISCO C: */}
                                  <div className={`py-1 px-1.5 rounded-lg border flex flex-col justify-center ${themeClasses.card}`}>
                                    <span className={`text-xs font-bold ${
                                      ag.disco_c_libre_percent < 10 ? 'text-rose-400 font-black animate-pulse' : ag.disco_c_libre_percent < 20 ? 'text-amber-400' : 'text-emerald-400'
                                    }`}>
                                      {ag.disco_c_libre_percent}% libre
                                    </span>
                                  </div>

                              </div>
                            </td>

                            {/* STATUS EDR */}
                            <td className="p-3 text-center">
                              <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[10px] border ${
                                ag.edr_status === 'RUNNING' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                              }`}>
                                {ag.edr_status === 'RUNNING' ? '🟢 ACTIVO' : '🔴 DETENIDO'}
                              </span>
                            </td>

                            {/* FIREWALL DE WINDOWS */}
                            <td className="p-3 text-center">
                              <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[10px] border flex items-center justify-center gap-1.5 w-max mx-auto ${
                                  ag.firewall_status 
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                              }`}>
                                  <i className={`fa-solid ${ag.firewall_status ? 'fa-shield-check' : 'fa-shield-xmark'} text-[11px]`}></i>
                                  <span>{ag.firewall_status ? 'ACTIVO' : 'DESACTIVADO'}</span>
                              </span>
                            </td>

                            {/* PROCESOS NO AUTORIZADOS */}
                            <td className="p-3 text-center">
                              {Array.isArray(ag.procesos_no_autorizados) && ag.procesos_no_autorizados.length > 0 ? (
                                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono text-[10px] font-bold">
                                  {ag.procesos_no_autorizados.join(', ')}
                                </span>
                              ) : (
                                <span className="text-slate-500 font-mono">-</span>
                              )}
                            </td>

                            {/* BSOD / LOGS CRÍTICOS */}
                            <td className="p-3 text-center">
                              {ag.bsod_reciente ? (
                                <span title={`Causa: ${ag.bsod_reciente.causa || 'N/A'}`} className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-[10px] font-bold cursor-help">
                                  ⚠️ BSOD ({ag.bsod_reciente.code})
                                </span>
                              ) : (
                                <span className="text-slate-500 font-mono text-[10px]">
                                  {ag.eventos_criticos_count > 0 ? `${ag.eventos_criticos_count} errores` : 'Limpio'}
                                </span>
                              )}
                            </td>

                            {/* ACCIÓN DETALLE */}
                            <td className="p-3 text-center">
                              <button
                                onClick={() => setAgenteSeleccionado(ag)}
                                className={`px-2.5 py-1 rounded-lg border transition font-semibold ${
                                  isDarkMode 
                                    ? 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700' 
                                    : 'bg-slate-100 hover:bg-slate-200 text-emerald-700 border-slate-300'
                                }`}
                              >
                                Ficha NOC
                              </button>
                            </td>

                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* MÓDULO AUDITORÍA DE SEGURIDAD */}
          {currentSection === 'audit' && (
            <window.AuditoriaSeguridadView />
          )}

          {/* MÓDULO MATRIZ RBAC Y PERMISOS */}
          {currentSection === 'rbac' && (
            <div className={`p-6 rounded-2xl border text-center ${themeClasses.card} ${themeClasses.textSecondary}`}>
              <i className="fa-solid fa-key text-2xl text-emerald-400 block mb-2"></i>
              Módulo de Configuración de Plantillas y Matriz RBAC Central
            </div>
          )}

          {/* MÓDULO SALUD BD Y SERVIDOR */}
          {currentSection === 'salud' && (
            <div className={`p-6 rounded-2xl border text-center ${themeClasses.card} ${themeClasses.textSecondary}`}>
              <i className="fa-solid fa-server text-2xl text-emerald-400 block mb-2"></i>
              Módulo de Diagnóstico de Salud de BD Dual y Servidores
            </div>
          )}

        </main>
      </div>

      {/* MODAL FICHA NOC DETALLE */}
      {agenteSeleccionado && (
        <window.FichaNocModal 
          agente={agenteSeleccionado} 
          onClose={() => setAgenteSeleccionado(null)} 
        />
      )}

    </div>
  );
};
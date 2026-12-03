// TablaConsumiblesAgrupada_2.js

const { useState, useMemo } = window.React;

window.TablaConsumiblesAgrupada = function TablaConsumiblesAgrupada({ 
  hardwareList = [], 
  consumiblesList = [], 
  insumosFilter = 'Todos',
  filtroUbicacion = 'TODAS', // <-- NUEVO: 'TODAS', 'PISO_3', 'PISO_4'
  filtroEstado = 'TODOS',    // <-- NUEVO: 'TODOS', 'En Stock', 'Asignado', etc.
  filtroTexto = '',         // <-- NUEVO: Búsqueda rápida por texto (S/N, tag, modelo)
  openHardware360, 
  setEditingInsumo, 
  renderUbicacionBadge 
}) {
  const [expandedCats, setExpandedCats] = useState({});
  const [expandedSubGroups, setExpandedSubGroups] = useState({});

  // Unificar Hardware en Stock + Consumibles con Filtros Dinámicos
  const agrupadoProcesado = useMemo(() => {
    const mapa = {};

    // 1. Filtrar el Hardware que está "En Stock"
    const hardwareEnStock = hardwareList.filter(h => h.estado === 'En Stock');

    // 2. Combinar ambas listas
    const listaCompleta = [
      ...hardwareEnStock.map(h => ({
        ...h,
        categoria: h.tipo || 'Hardware',
        nombre: `${h.marca} ${h.modelo}`,
        esSerializado: true
      })),
      ...consumiblesList.map(c => ({
        ...c,
        esSerializado: false
      }))
    ];

    // 3. APLICAR FILTROS MULTINIVEL
    const listaFiltrada = listaCompleta.filter(item => {
      // A. Filtro por Botones Superiores (Categoría)
      if (insumosFilter !== 'Todos') {
        if ((item.categoria || '').toLowerCase() !== insumosFilter.toLowerCase()) return false;
      }

      // B. Filtro por Ubicación / Depósito
      if (filtroUbicacion !== 'TODAS') {
        const u = item.ubicacion || item.ubicacion_deposito || '';
        if (filtroUbicacion === 'PISO_3' && !u.includes('Piso 3')) return false;
        if (filtroUbicacion === 'PISO_4' && !u.includes('Piso 4')) return false;
      }

      // C. Filtro por Estado
      if (filtroEstado !== 'TODOS') {
        const st = item.estado || 'En Stock';
        if (st !== filtroEstado) return false;
      }

      // D. Búsqueda Rápida por Texto Libre (Código, Serial, Marca, Modelo, Nombre)
      if (filtroTexto.trim() !== '') {
        const q = filtroTexto.toLowerCase().trim();
        const cod = (item.codigo_activo || '').toLowerCase();
        const ser = (item.serial || '').toLowerCase();
        const mar = (item.marca || '').toLowerCase();
        const mod = (item.modelo || '').toLowerCase();
        const nom = (item.nombre || '').toLowerCase();

        const coincide = cod.includes(q) || ser.includes(q) || mar.includes(q) || mod.includes(q) || nom.includes(q);
        if (!coincide) return false;
      }

      return true;
    });

    // 4. Agrupar por Categoría Global -> Marca/Modelo
    listaFiltrada.forEach(item => {
      const cat = item.categoria || 'Sin Categoría';
      const marcaModeloKey = item.esSerializado 
        ? (item.marca || 'Genérico').trim() 
        : (item.nombre || 'Genérico').trim();

      if (!mapa[cat]) {
        mapa[cat] = {
          nombreCategoria: cat,
          stockTotal: 0,
          stockMinimoGlobal: item.stock_minimo_categoria || 10,
          subGrupos: {}
        };
      }

      const cantidad = item.esSerializado ? 1 : Number(item.stock_actual || 1);
      mapa[cat].stockTotal += cantidad;

      if (!mapa[cat].subGrupos[marcaModeloKey]) {
        mapa[cat].subGrupos[marcaModeloKey] = {
          nombreSubGrupo: marcaModeloKey,
          items: [],
          stockSubGrupo: 0
        };
      }

      mapa[cat].subGrupos[marcaModeloKey].items.push(item);
      mapa[cat].subGrupos[marcaModeloKey].stockSubGrupo += cantidad;
    });

    return Object.values(mapa).map(cat => ({
      ...cat,
      subGruposList: Object.values(cat.subGrupos)
    }));
  }, [hardwareList, consumiblesList, insumosFilter, filtroUbicacion, filtroEstado, filtroTexto]);

  const toggleCat = (catName) => {
    setExpandedCats(prev => ({ ...prev, [catName]: !prev[catName] }));
  };

  const toggleSubGroup = (subKey) => {
    setExpandedSubGroups(prev => ({ ...prev, [subKey]: !prev[subKey] }));
  };

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="text-xs text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
          <tr>
            <th className="p-4 w-10"></th>
            <th className="p-4">Categoría Global</th>
            <th className="p-4">Marcas / Grupos</th>
            <th className="p-4 text-center">Stock Físico Real</th>
            <th className="p-4 text-center">Umbral Mínimo</th>
            <th className="p-4 text-center">Estado de Stock</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {agrupadoProcesado.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                No hay activos ni consumibles que coincidan con los filtros seleccionados.
              </td>
            </tr>
          ) : (
            agrupadoProcesado.map(grupo => {
              // Si hay búsqueda por texto activa, mantener categorías expandidas automáticamente
              const autoExpand = filtroTexto.trim().length > 0;
              const isCatExpanded = autoExpand || expandedCats[grupo.nombreCategoria];
              const total = grupo.stockTotal;
              const min = grupo.stockMinimoGlobal;
              const umbralCritico = Math.floor(min / 2);

              let badgeState = { text: '✓ Óptimo', style: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
              if (total <= umbralCritico) {
                badgeState = { text: '🚨 Stock Crítico', style: 'bg-rose-500/20 text-rose-400 border-rose-500/40 font-black animate-pulse' };
              } else if (total <= min) {
                badgeState = { text: '⚠️ Stock Bajo', style: 'bg-amber-500/20 text-amber-400 border-amber-500/30 font-bold' };
              }

              const resumenMarcas = grupo.subGruposList.map(s => s.nombreSubGrupo).join(', ');

              return (
                <React.Fragment key={grupo.nombreCategoria}>
                  {/* NIVEL 1: CATEGORÍA GLOBAL */}
                  <tr 
                    onClick={() => toggleCat(grupo.nombreCategoria)}
                    className="hover:bg-slate-800/50 cursor-pointer bg-slate-900/90 font-semibold transition select-none"
                  >
                    <td className="p-4 text-center text-slate-500">
                      <i className={`fa-solid ${isCatExpanded ? 'fa-chevron-down text-emerald-400' : 'fa-chevron-right'} text-xs transition-transform`}></i>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-bold text-sky-400 uppercase bg-sky-500/10 px-2.5 py-1 rounded-lg border border-sky-500/20">
                        {grupo.nombreCategoria}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-slate-400">
                      {resumenMarcas || 'Sin especificar'}
                    </td>
                    <td className="p-4 text-center font-extrabold text-base text-slate-100 font-mono">
                      {total} unidades
                    </td>
                    <td className="p-4 text-center text-xs font-mono text-slate-400">
                      {min}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider border ${badgeState.style}`}>
                        {badgeState.text}
                      </span>
                    </td>
                  </tr>

                  {/* NIVEL 2: DESGLOSE POR MARCA */}
                  {isCatExpanded && (
                    <tr>
                      <td colSpan={6} className="p-0 bg-slate-950/70 border-b border-slate-800">
                        <div className="p-3 pl-10 space-y-2">
                          {grupo.subGruposList.map(subGrupo => {
                            const subKey = `${grupo.nombreCategoria}_${subGrupo.nombreSubGrupo}`;
                            const isSubExpanded = autoExpand || expandedSubGroups[subKey];

                            return (
                              <div key={subKey} className="rounded-xl border border-slate-800/80 bg-slate-900/80 overflow-hidden">
                                <div 
                                  onClick={() => toggleSubGroup(subKey)}
                                  className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-800/60 transition select-none"
                                >
                                  <div className="flex items-center gap-3">
                                    <i className={`fa-solid ${isSubExpanded ? 'fa-chevron-down text-sky-400' : 'fa-chevron-right text-slate-500'} text-xs w-3`}></i>
                                    <span className="font-bold text-slate-100 text-sm">{subGrupo.nombreSubGrupo}</span>
                                  </div>

                                  <div className="flex items-center gap-4">
                                    <span className="text-xs font-mono text-slate-300">
                                      Unidades: <strong className="text-emerald-400 font-bold">{subGrupo.stockSubGrupo}</strong>
                                    </span>
                                    <span className="text-[10px] text-slate-500 uppercase tracking-wide">
                                      {isSubExpanded ? 'Ocultar equipos' : 'Ver equipos'}
                                    </span>
                                  </div>
                                </div>

                                {/* NIVEL 3: UNIDADES EN STOCK */}
                                {isSubExpanded && (
                                  <div className="p-3 bg-slate-950/90 border-t border-slate-800/60 space-y-1.5 pl-8">
                                    {subGrupo.items.map(subItem => (
                                      <div 
                                        key={subItem.id} 
                                        className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between text-xs hover:border-slate-700 transition"
                                      >
                                        <div className="flex items-center gap-3">
                                          <span className="font-mono text-sky-400 font-bold bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20 text-[11px]">
                                            {subItem.codigo_activo || `SKU-${subItem.id}`}
                                          </span>
                                          <div>
                                            <span className="font-bold text-slate-200">{subItem.marca || ''} {subItem.modelo || subItem.nombre}</span>
                                            <div className="flex items-center gap-3 text-slate-400 text-[10px] mt-0.5">
                                              <span className="font-mono text-emerald-400">
                                                S/N: <strong className="text-slate-200">{subItem.serial || 'Sin Serial'}</strong>
                                              </span>
                                              <span>•</span>
                                              {renderUbicacionBadge ? renderUbicacionBadge(subItem.ubicacion || subItem.ubicacion_deposito || 'Depósito Principal (Piso 4)') : null}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                            {subItem.estado || 'En Stock'}
                                          </span>

                                          {subItem.esSerializado ? (
                                            <button
                                              onClick={() => openHardware360 && openHardware360(subItem.id)}
                                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-sky-500/20 text-slate-300 hover:text-sky-400 border border-slate-700 transition font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
                                            >
                                              <i className="fa-solid fa-expand text-[9px]"></i>
                                              <span>Ver Ficha 360°</span>
                                            </button>
                                          ) : (
                                            <button
                                              onClick={() => setEditingInsumo && setEditingInsumo(subItem)}
                                              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-sky-500/20 text-slate-400 hover:text-sky-400 border border-slate-700 transition flex items-center justify-center text-xs cursor-pointer"
                                              title="Editar Ítem"
                                            >
                                              <i className="fa-solid fa-pen-to-square"></i>
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};
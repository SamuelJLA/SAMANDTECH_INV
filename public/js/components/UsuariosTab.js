const { useState, useMemo } = window.React;

function UsuariosTab({ 
  usuariosList = [], 
  departamentosList = [], 
  currentUser, 
  puedeEditar, 
  openUser360, 
  loadAllData 
}) {
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [collapsedDptos, setCollapsedDptos] = useState({});
  const [isUserAddModalOpen, setIsUserAddModalOpen] = useState(false);

  // 1. ORDENAR DEPARTAMENTOS ALFABÉTICAMENTE
  const departamentosOrdenados = useMemo(() => {
    return [...departamentosList].sort((a, b) => 
      (a.nombre || '').localeCompare(b.nombre || '', undefined, { sensitivity: 'base' })
    );
  }, [departamentosList]);

  return (
    <div className="space-y-4">
      {/* BARRA SUPERIOR DE BÚSQUEDA Y ACCIONES */}
      <div className="flex flex-wrap justify-between items-center bg-slate-900 p-4 rounded-2xl border border-slate-800 gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-folder-tree text-emerald-400"></i>
            <span>Directorio de Usuarios por Departamento</span>
          </h3>
          <p className="text-xs text-slate-400">Estructura segmentada Active Directory (OU)</p>
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-md justify-end">
          <div className="relative w-full max-w-xs">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
            <input
              type="text"
              placeholder="Filtrar por nombre, SAM, cargo..."
              value={userSearchQuery}
              onChange={(e) => setUserSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-400 transition"
            />
          </div>

          {puedeEditar && (
            <button
              onClick={() => setIsUserAddModalOpen(true)}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg shadow-emerald-500/20 shrink-0 cursor-pointer"
            >
              <i className="fa-solid fa-user-plus"></i>
              <span>Agregar Usuario</span>
            </button>
          )}
        </div>
      </div>

      {/* RENDER DE DEPARTAMENTOS ORDENADOS ALFABÉTICAMENTE */}
      {departamentosOrdenados.map(dpto => {
        const usuariosDelDpto = usuariosList.filter(u => {
          const matchDpto = u.departamento_id === dpto.id;
          const q = userSearchQuery.toLowerCase().trim();
          
          const matchQuery = !q || (
            (u.nombre_completo && u.nombre_completo.toLowerCase().includes(q)) ||
            (u.sam_account_name && u.sam_account_name.toLowerCase().includes(q)) ||
            (u.cargo && u.cargo.toLowerCase().includes(q)) ||
            (dpto.nombre && dpto.nombre.toLowerCase().includes(q))
          );
          return matchDpto && matchQuery;
        });

        if (userSearchQuery.trim() !== '' && usuariosDelDpto.length === 0) {
          return null;
        }

        const isCollapsed = collapsedDptos[dpto.id];

        const toggleCollapse = () => {
          setCollapsedDptos(prev => ({
            ...prev,
            [dpto.id]: !prev[dpto.id]
          }));
        };

        return (
          <div key={dpto.id} className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl transition-all">
            <div 
              onClick={toggleCollapse}
              className="p-4 bg-slate-950 border-b border-slate-800/80 flex justify-between items-center cursor-pointer hover:bg-slate-900/80 transition select-none"
            >
              <div className="flex items-center gap-3">
                <i className={`fa-solid ${isCollapsed && !userSearchQuery ? 'fa-chevron-right text-slate-500' : 'fa-chevron-down text-emerald-400'} text-xs w-3 transition-transform duration-200`}></i>
                <i className={`fa-solid ${isCollapsed && !userSearchQuery ? 'fa-folder' : 'fa-folder-open'} text-amber-400 text-base`}></i>
                <span className="font-bold text-slate-100 text-sm tracking-wide">{dpto.nombre}</span>
                <span className="text-[10px] font-mono font-bold bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
                  {usuariosDelDpto.length} usuarios
                </span>
              </div>

              <span className="text-slate-500 text-xs hover:text-slate-300 font-medium">
                {isCollapsed && !userSearchQuery ? 'Desplegar' : 'Contraer'}
              </span>
            </div>

            {(!isCollapsed || userSearchQuery.trim() !== '') && (
              <div>
                {usuariosDelDpto.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 italic text-center">
                    No hay usuarios asignados a este departamento.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="text-[10px] text-slate-500 uppercase bg-slate-950/40 border-b border-slate-800/60 font-bold tracking-wider">
                        <tr>
                          <th className="p-3 pl-5">sAMAccountName</th>
                          <th className="p-3">Nombre Completo</th>
                          <th className="p-3">Cargo</th>
                          {/* 👈 SE QUITÓ LA COLUMNA CORREO CORPORATIVO */}
                          <th className="p-3 text-center">Ficha 360°</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {usuariosDelDpto.map(u => (
                          <tr key={u.id} className="hover:bg-slate-800/30 transition">
                            <td className="p-3 pl-5 font-mono text-sky-400 text-xs font-semibold">{u.sam_account_name}</td>
                            <td className="p-3 font-semibold text-slate-200">{u.nombre_completo}</td>
                            <td className="p-3 text-slate-400 text-xs">{u.cargo || 'Sin registrar'}</td>
                            
                            <td className="p-3 text-center">
                              <button
                                onClick={() => openUser360(u.id)}
                                className="px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Ver Ficha
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* MODAL NUEVO USUARIO */}
      {isUserAddModalOpen && window.ModalNuevoUsuario && (
        <window.ModalNuevoUsuario
          onClose={() => setIsUserAddModalOpen(false)}
          departamentosList={departamentosList}
          loadAllData={loadAllData}
        />
      )}
    </div>
  );
}

window.UsuariosTab = UsuariosTab;
const { useState } = window.React;

function HardwareTab({ hardwareList = [], openHardware360 }) {
  const [filterCategory, setFilterCategory] = useState('Todos');
  const [showTelefoniaMenu, setShowTelefoniaMenu] = useState(false);
  const [showPerifericosMenu, setShowPerifericosMenu] = useState(false);

  // Filtrado de la lista
  const filteredList = hardwareList.filter(item => {
    if (filterCategory === 'Todos') return true;
    if (filterCategory === 'Telefonía') return ['Teléfono', 'Líneas'].includes(item.tipo);
    if (filterCategory === 'Periféricos') return ['Teclado', 'Mouse', 'Headset', 'Cableado'].includes(item.tipo);
    return item.tipo === filterCategory;
  });

  const esModoTelefono = filterCategory === 'Teléfono';
  const esModoLineas = filterCategory === 'Líneas';
  const esModoTelefoniaGeneral = filterCategory === 'Telefonía';

  return (
    <div className="space-y-4">
      {/* BARRA SUPERIOR DE FILTROS */}
      <div className="flex flex-wrap justify-between items-center bg-slate-900 p-3 rounded-2xl border border-slate-800 gap-3">
        <div className="flex flex-wrap items-center gap-2">
          
          {/* BOTONES DIRECTOS */}
          {['Todos', 'Desktop', 'Laptop', 'Monitor', 'Impresora', 'Bolso'].map(cat => (
            <button 
              key={cat}
              onClick={() => {
                setFilterCategory(cat);
                setShowPerifericosMenu(false);
                setShowTelefoniaMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                filterCategory === cat 
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20' 
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}>
              {cat}
            </button>
          ))}

          {/* DESPLEGABLE: TELEFONÍA */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowTelefoniaMenu(!showTelefoniaMenu);
                setShowPerifericosMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                ['Telefonía', 'Teléfono', 'Líneas'].includes(filterCategory)
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>Telefonía</span>
              {['Teléfono', 'Líneas'].includes(filterCategory) && (
                <span className="text-[10px] bg-slate-950 text-emerald-400 px-1.5 py-0.5 rounded-md font-mono font-bold">
                  {filterCategory}
                </span>
              )}
              <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${showTelefoniaMenu ? 'rotate-180' : ''}`}></i>
            </button>

            {showTelefoniaMenu && (
              <div className="absolute left-0 mt-2 w-36 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-1 z-50 animate-fade-in">
                {['Teléfono', 'Líneas'].map(itemTel => (
                  <button
                    key={itemTel}
                    type="button"
                    onClick={() => {
                      setFilterCategory(itemTel);
                      setShowTelefoniaMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-between cursor-pointer ${
                      filterCategory === itemTel ? 'bg-emerald-500/10 text-emerald-400 font-bold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{itemTel}</span>
                    {filterCategory === itemTel && <i className="fa-solid fa-check text-[10px]"></i>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* DESPLEGABLE: PERIFÉRICOS */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowPerifericosMenu(!showPerifericosMenu);
                setShowTelefoniaMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                ['Periféricos', 'Teclado', 'Mouse', 'Headset', 'Cableado'].includes(filterCategory)
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>Periféricos</span>
              {['Teclado', 'Mouse', 'Headset', 'Cableado'].includes(filterCategory) && (
                <span className="text-[10px] bg-slate-950 text-emerald-400 px-1.5 py-0.5 rounded-md font-mono font-bold">
                  {filterCategory}
                </span>
              )}
              <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${showPerifericosMenu ? 'rotate-180' : ''}`}></i>
            </button>

            {showPerifericosMenu && (
              <div className="absolute left-0 mt-2 w-40 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-1 z-50 animate-fade-in">
                {['Teclado', 'Mouse', 'Headset', 'Cableado'].map(peri => (
                  <button
                    key={peri}
                    type="button"
                    onClick={() => {
                      setFilterCategory(peri);
                      setShowPerifericosMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-between cursor-pointer ${
                      filterCategory === peri ? 'bg-emerald-500/10 text-emerald-400 font-bold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{peri}</span>
                    {filterCategory === peri && <i className="fa-solid fa-check text-[10px]"></i>}
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>

        <span className="text-xs font-mono font-bold text-slate-400">
          Total: <strong className="text-emerald-400">{filteredList.length}</strong>
        </span>
      </div>

      {/* TABLA DE HARDWARE / TELEFONÍA / LÍNEAS */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="text-[10px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800 font-bold tracking-wider">
            <tr>
              <th className="p-3.5 pl-5">CÓDIGO</th>
              
              {/* VISTA DEDICADA A LÍNEAS */}
              {esModoLineas ? (
                <>
                  <th className="p-3.5">PROVEEDOR</th>
                  <th className="p-3.5">NÚMERO</th>
                  <th className="p-3.5">EQUIPO ASOCIADO</th>
                </>
              ) : esModoTelefono || esModoTelefoniaGeneral ? (
                /* VISTA PARA TELÉFONOS O TELEFONÍA GENERAL */
                <>
                  <th className="p-3.5">MARCA Y MODELO</th>
                  <th className="p-3.5">ETIQUETA</th>
                  <th className="p-3.5">IMEI / LÍNEAS ASOCIADAS</th>
                </>
              ) : (
                /* VISTA ESTÁNDAR DE HARDWARE */
                <>
                  <th className="p-3.5">MARCA Y MODELO</th>
                  <th className="p-3.5">SERIAL</th>
                  <th className="p-3.5">PUESTO / IP</th>
                </>
              )}

              <th className="p-3.5">USUARIO ASIGNADO</th>
              <th className="p-3.5 text-center">VER FICHA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {filteredList.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                  No hay activos registrados en esta categoría.
                </td>
              </tr>
            ) : (
              filteredList.map(item => {
                let imeiInfo = 'N/A';
                let numLinea = 'N/A';
                let tlfVinculadoInfo = null;
                let lineasEnTelefono = [];

                if (item.especificaciones) {
                  try {
                    const specs = JSON.parse(item.especificaciones);
                    if (specs.imei1 || specs.imei2) {
                      imeiInfo = `IMEI 1: ${specs.imei1 || 'N/A'}${specs.imei2 ? ` | IMEI 2: ${specs.imei2}` : ''}`;
                    }
                    numLinea = specs.numero_linea || item.serial || 'N/A';

                    // Si el teléfono tiene líneas vinculadas
                    if (specs.linea1_id || specs.linea2_id) {
                      const l1 = hardwareList.find(h => Number(h.id) === Number(specs.linea1_id));
                      const l2 = hardwareList.find(h => Number(h.id) === Number(specs.linea2_id));
                      if (l1) lineasEnTelefono.push(`SIM 1: ${l1.serial || l1.codigo_activo}`);
                      if (l2) lineasEnTelefono.push(`SIM 2: ${l2.serial || l2.codigo_activo}`);
                    }
                  } catch (e) {}
                }

                // SI ES UNA LÍNEA, BUSCAMOS EL TELÉFONO DONDE ESTÁ INSERTADA
                if (esModoLineas) {
                  const tlfFound = hardwareList.find(h => {
                    if (h.tipo !== 'Teléfono' || !h.especificaciones) return false;
                    try {
                      const specs = JSON.parse(h.especificaciones);
                      return Number(specs.linea1_id) === Number(item.id) || Number(specs.linea2_id) === Number(item.id);
                    } catch (e) { return false; }
                  });

                  if (tlfFound) {
                    tlfVinculadoInfo = `${tlfFound.marca} ${tlfFound.modelo} (${tlfFound.serial || 'Sin Etiqueta'})`;
                  }
                }

                return (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-3.5 pl-5 font-mono text-emerald-400 font-bold">{item.codigo_activo}</td>

                    {/* RENDERING CONDICIONAL SEGÚN LA CATEGORÍA */}
                    {esModoLineas ? (
                      <>
                        <td className="p-3.5 font-semibold text-slate-200">
                          {item.marca || 'Movistar / Digitel'}
                          <span className="block text-[10px] text-slate-500 font-normal">{item.modelo || 'Corporativo'}</span>
                        </td>
                        <td className="p-3.5 font-mono text-emerald-400 font-bold">
                          {numLinea}
                        </td>
                        <td className="p-3.5 font-mono text-sky-400 text-[11px]">
                          {tlfVinculadoInfo ? (
                            <span className="bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-md font-semibold">
                              <i className="fa-solid fa-mobile-screen mr-1 text-[10px]"></i>
                              {tlfVinculadoInfo}
                            </span>
                          ) : (
                            <span className="text-slate-500 italic">Línea sin teléfono</span>
                          )}
                        </td>
                      </>
                    ) : esModoTelefono || esModoTelefoniaGeneral ? (
                      <>
                        <td className="p-3.5 font-semibold text-slate-200">
                          {item.marca} {item.modelo}
                          <span className="block text-[10px] text-slate-500 font-normal">{item.tipo}</span>
                        </td>
                        <td className="p-3.5 font-mono text-amber-300 font-bold">
                          {item.serial ? (
                            <span className="bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                              {item.serial}
                            </span>
                          ) : 'S/E'}
                        </td>
                        <td className="p-3.5 font-mono text-[11px]">
                          <div className="text-sky-400">{imeiInfo}</div>
                          {lineasEnTelefono.length > 0 && (
                            <div className="text-emerald-400 text-[10px] font-bold mt-0.5 flex gap-1.5 flex-wrap">
                              {lineasEnTelefono.map((lin, idx) => (
                                <span key={idx} className="bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                                  <i className="fa-solid fa-sim-card mr-1 text-[9px]"></i>
                                  {lin}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-3.5 font-semibold text-slate-200">
                          {item.marca} {item.modelo}
                          <span className="block text-[10px] text-slate-500 font-normal">{item.tipo}</span>
                        </td>
                        <td className="p-3.5 font-mono text-slate-400">{item.serial || 'N/A'}</td>
                        
                        {/* 1. CELDAS DE PUESTO / IP ADAPTATIVA */}
                        <td className="p-3.5 text-slate-300 font-mono">
                          {item.puesto_codigo || item.codigo_puesto ? (
                            <span className="text-sky-400 font-bold">{item.puesto_codigo || item.codigo_puesto}</span>
                          ) : item.estado === 'Asignado' ? (
                            <span className="text-amber-400/90 font-sans font-semibold">Uso Departamental</span>
                          ) : (
                            <span className="text-slate-400">En Stock</span>
                          )}
                          {item.ip_address && item.ip_address !== 'DHCP' ? ` (${item.ip_address})` : ''}
                        </td>
                      </>
                    )}

                    {/* 2. CELDA DE USUARIO / DEPARTAMENTO ADAPTATIVA */}
                    <td className="p-3.5">
                      {item.departamento_nombre ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 text-xs font-bold">
                          <i className="fa-solid fa-building text-[10px]"></i>
                          <span>{item.departamento_nombre}</span>
                        </span>
                      ) : item.usuario_nombre ? (
                        <span className="text-slate-200 font-semibold">{item.usuario_nombre}</span>
                      ) : (
                        <span className="text-slate-500 italic text-xs">Sin Asignar</span>
                      )}
                    </td>

                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => openHardware360 && openHardware360(item.id)}
                        className="px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[11px] font-bold transition cursor-pointer"
                      >
                        Ficha 360°
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

window.HardwareTab = HardwareTab;
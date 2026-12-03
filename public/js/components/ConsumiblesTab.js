const { useState } = window.React;
const TablaConsumiblesAgrupada = window.TablaConsumiblesAgrupada;

function ConsumiblesTab({
  hardwareList = [],
  consumiblesList = [],
  openHardware360,
  setEditingInsumo,
  renderUbicacionBadge,
  setIsGestionCatOpen,
  setIsAddModalOpen,
  puedeEditar
}) {
  const [insumosFilter, setInsumosFilter] = useState('Todos');
  const [showTelefoniaMenu, setShowTelefoniaMenu] = useState(false);
  const [showPerifericosMenu, setShowPerifericosMenu] = useState(false);

  const [filtroUbicacion, setFiltroUbicacion] = useState('TODAS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroTexto, setFiltroTexto] = useState('');

  return (
    <div className="space-y-4">
      {/* BARRA SUPERIOR DE FILTROS Y ACCIONES */}
      <div className="flex flex-wrap justify-between items-center bg-slate-900 p-3 rounded-2xl border border-slate-800 gap-3">
        
        {/* BOTONES DE FILTRADO POR CATEGORÍA */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* BOTONES DIRECTOS */}
          {['Todos', 'Desktop', 'Laptop', 'Monitor', 'Impresora', 'Bolso'].map(cat => (
            <button 
              key={cat}
              onClick={() => {
                setInsumosFilter(cat);
                setShowPerifericosMenu(false);
                setShowTelefoniaMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                insumosFilter === cat 
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20' 
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}>
              {cat}
            </button>
          ))}

          {/* MENÚ DESPLEGABLE: TELEFONÍA (TELÉFONO + LÍNEAS) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowTelefoniaMenu(!showTelefoniaMenu);
                setShowPerifericosMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                ['Teléfono', 'Líneas'].includes(insumosFilter)
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>Telefonía</span>
              {['Teléfono', 'Líneas'].includes(insumosFilter) && (
                <span className="text-[10px] bg-slate-950 text-emerald-400 px-1.5 py-0.5 rounded-md font-mono font-bold">
                  {insumosFilter}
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
                      setInsumosFilter(itemTel);
                      setShowTelefoniaMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-between cursor-pointer ${
                      insumosFilter === itemTel ? 'bg-emerald-500/10 text-emerald-400 font-bold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{itemTel}</span>
                    {insumosFilter === itemTel && <i className="fa-solid fa-check text-[10px]"></i>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* MENÚ DESPLEGABLE: PERIFÉRICOS */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowPerifericosMenu(!showPerifericosMenu);
                setShowTelefoniaMenu(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                ['Periféricos', 'Teclado', 'Mouse', 'Headset'].includes(insumosFilter)
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>Periféricos</span>
              {['Teclado', 'Mouse', 'Headset'].includes(insumosFilter) && (
                <span className="text-[10px] bg-slate-950 text-emerald-400 px-1.5 py-0.5 rounded-md font-mono font-bold">
                  {insumosFilter}
                </span>
              )}
              <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${showPerifericosMenu ? 'rotate-180' : ''}`}></i>
            </button>

            {showPerifericosMenu && (
              <div className="absolute left-0 mt-2 w-40 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-1 z-50 animate-fade-in">
                {['Teclado', 'Mouse', 'Headset'].map(peri => (
                  <button
                    key={peri}
                    type="button"
                    onClick={() => {
                      setInsumosFilter(peri);
                      setShowPerifericosMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-between cursor-pointer ${
                      insumosFilter === peri ? 'bg-emerald-500/10 text-emerald-400 font-bold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{peri}</span>
                    {insumosFilter === peri && <i className="fa-solid fa-check text-[10px]"></i>}
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* ACCIONES DE GESTIÓN */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsGestionCatOpen && setIsGestionCatOpen(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <i className="fa-solid fa-tags text-sky-400"></i>
            <span>Categorías</span>
          </button>

          {puedeEditar && (
            <button
              onClick={() => setIsAddModalOpen && setIsAddModalOpen(true)}
              className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              <i className="fa-solid fa-plus"></i>
              <span>Nuevo Activo / Lote</span>
            </button>
          )}
        </div>
      </div>

      {/* BARRA DE FILTROS SECUNDARIA: UBICACIÓN, ESTADO Y BÚSQUEDA */}
<div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 mb-5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
  
  <div className="flex items-center gap-3 flex-1 min-w-[280px]">
    <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center text-xs">
      <i className="fa-solid fa-filter"></i>
    </div>
    
    {/* SELECTOR DE UBICACIÓN / DEPÓSITO */}
    <div className="flex flex-col">
      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Ubicación</label>
      <select
        value={filtroUbicacion}
        onChange={(e) => setFiltroUbicacion(e.target.value)}
        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-sky-300 font-bold focus:outline-none focus:border-sky-500 cursor-pointer"
      >
        <option value="TODAS">🏢 Todas las Ubicaciones</option>
        <option value="PISO_3">🔧 Tecnología (Piso 3)</option>
        <option value="PISO_4">📦 Depósito Principal (Piso 4)</option>
      </select>
    </div>

    {/* SELECTOR DE ESTADO */}
    <div className="flex flex-col">
      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Estado</label>
      <select
        value={filtroEstado}
        onChange={(e) => setFiltroEstado(e.target.value)}
        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-emerald-400 font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
      >
        <option value="TODOS">📌 Todos los Estados</option>
        <option value="En Stock">En Stock</option>
        <option value="Asignado">Asignado</option>
        <option value="En Mantenimiento">En Mantenimiento</option>
        <option value="Baja">Baja</option>
      </select>
    </div>
  </div>

  {/* BUSCADOR RÁPIDO EN TIEMPO REAL */}
  <div className="flex flex-col w-full sm:w-64">
    <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Búsqueda rápida</label>
    <div className="relative">
      <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-xs text-slate-500"></i>
      <input
        type="text"
        placeholder="Filtrar por S/N, Tag, Modelo..."
        value={filtroTexto}
        onChange={(e) => setFiltroTexto(e.target.value)}
        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400 font-medium"
      />
      {filtroTexto && (
        <button 
          onClick={() => setFiltroTexto('')}
          className="absolute right-2.5 top-1.5 text-slate-400 hover:text-slate-200 text-sm font-bold cursor-pointer"
        >
          &times;
        </button>
      )}
    </div>
  </div>

</div>

      {/* TABLA AGRUPADA DE STOCK */}
{TablaConsumiblesAgrupada && (
  <TablaConsumiblesAgrupada 
    hardwareList={hardwareList}
    consumiblesList={consumiblesList}
    insumosFilter={insumosFilter}
    filtroUbicacion={filtroUbicacion}
    filtroEstado={filtroEstado}
    filtroTexto={filtroTexto}
    openHardware360={openHardware360}
    setEditingInsumo={setEditingInsumo}
    renderUbicacionBadge={renderUbicacionBadge}
  />
)}
    </div>
  );
}

window.ConsumiblesTab = ConsumiblesTab;
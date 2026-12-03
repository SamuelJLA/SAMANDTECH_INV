const { useState, useEffect } = window.React;

function ModalDepartamentos({ onClose, loadAllData }) {
  const [departamentos, setDepartamentos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  
  // Estado para el mini modal de creación
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [loading, setLoading] = useState(false);

  // Estado para edición inline
  const [editingId, setEditingId] = useState(null);
  const [editNombre, setEditNombre] = useState('');

  // 👁️ Estado para departamentos ocultos en el croquis
  const [dptosOcultos, setDptosOcultos] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('dptos_ocultos_croquis') || '[]');
    } catch (e) {
      return [];
    }
  });

  const fetchDptos = async () => {
    try {
      const data = await fetchJson('/api/departamentos');
      setDepartamentos(data);
    } catch (err) {
      console.error('Error al cargar departamentos:', err);
    }
  };

  useEffect(() => {
    fetchDptos();
  }, []);

  // 👁️ Función para alternar la visibilidad de la etiqueta en el mapa
  const toggleVisibilidad = (id) => {
    setDptosOcultos(prev => {
      const nuevos = prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id];
      
      localStorage.setItem('dptos_ocultos_croquis', JSON.stringify(nuevos));
      return nuevos;
    });

    if (loadAllData) loadAllData(true);
  };

  const handleCrear = async (e) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    setLoading(true);
    try {
      await fetch('/api/departamentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: nuevoNombre })
      });
      setNuevoNombre('');
      setShowCreateModal(false);
      await fetchDptos();
      if (loadAllData) loadAllData();
    } catch (err) {
      alert('Error al crear departamento');
    } finally {
      setLoading(false);
    }
  };

  const handleGuardarEdicion = async (id) => {
    if (!editNombre.trim()) return;
    try {
      await fetch(`/api/departamentos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: editNombre })
      });
      setEditingId(null);
      await fetchDptos();
      if (loadAllData) loadAllData();
    } catch (err) {
      alert('Error al editar departamento');
    }
  };

  const handleEliminar = async (id) => {
    if (!confirm('¿Eliminar este departamento? Los usuarios vinculados quedarán sin departamento asignado.')) return;
    try {
      await fetch(`/api/departamentos/${id}`, { method: 'DELETE' });
      await fetchDptos();
      if (loadAllData) loadAllData();
    } catch (err) {
      alert('Error al eliminar departamento');
    }
  };

  // Filtrado en tiempo real según la búsqueda
  const departamentosFiltrados = departamentos.filter(dpto => 
    dpto.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Gestión de Departamentos</h3>
            <p className="text-xs text-slate-400">Agrega, edita, elimina o visibiliza áreas de la organización</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold cursor-pointer">&times;</button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          
          {/* Barra de Búsqueda + Botón Crear */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
              <input 
                type="text" 
                placeholder="Buscar departamento..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <i className="fa-solid fa-plus"></i>
              <span>Crear</span>
            </button>
          </div>

          {/* Lista de Departamentos */}
          <div className="space-y-2 pt-2">
            {departamentosFiltrados.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-4">No se encontraron departamentos.</p>
            ) : (
              departamentosFiltrados.map((dpto) => {
                const estaOculto = dptosOcultos.includes(dpto.id);

                return (
                  <div 
                    key={dpto.id} 
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                      estaOculto 
                        ? 'bg-slate-950/40 border-slate-800/60 opacity-60' 
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    {editingId === dpto.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input 
                          type="text" 
                          value={editNombre}
                          onChange={(e) => setEditNombre(e.target.value)}
                          className="flex-1 bg-slate-900 border border-emerald-500/50 rounded-lg px-2.5 py-1 text-sm text-slate-100 focus:outline-none"
                          autoFocus
                        />
                        <button onClick={() => handleGuardarEdicion(dpto.id)} className="text-emerald-400 hover:text-emerald-300 text-xs font-bold px-2 py-1 bg-emerald-500/10 rounded-lg border border-emerald-500/20 cursor-pointer">Guardar</button>
                        <button onClick={() => setEditingId(null)} className="text-slate-400 hover:text-slate-300 text-xs px-2 py-1 cursor-pointer">Cancelar</button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-sm ${estaOculto ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
                            {dpto.nombre}
                          </span>
                          {estaOculto && (
                            <span className="text-[9px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded font-mono font-bold">
                              Oculto en Mapa
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {/* 👁️ BOTÓN DE VISIBILIDAD */}
                          <button
                            onClick={() => toggleVisibilidad(dpto.id)}
                            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                              estaOculto
                                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                : 'bg-slate-900 hover:bg-slate-800 text-sky-400 border border-slate-700'
                            }`}
                            title={estaOculto ? "Mostrar etiqueta en Croquis" : "Ocultar etiqueta en Croquis"}
                          >
                            <i className={`fa-solid ${estaOculto ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                          </button>

                          <button 
                            onClick={() => { setEditingId(dpto.id); setEditNombre(dpto.nombre); }}
                            className="text-slate-400 hover:text-sky-400 text-xs p-1.5 transition cursor-pointer"
                            title="Editar nombre"
                          >
                            <i className="fa-solid fa-pen"></i>
                          </button>

                          <button 
                            onClick={() => handleEliminar(dpto.id)}
                            className="text-slate-400 hover:text-rose-400 text-xs p-1.5 transition cursor-pointer"
                            title="Eliminar departamento"
                          >
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition cursor-pointer">Cerrar</button>
        </div>

        {/* Mini Modal para Crear Departamento */}
        {showCreateModal && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-6 z-10">
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl w-full max-w-sm shadow-2xl space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-bold text-slate-100">Nuevo Departamento</h4>
                <button 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-slate-400 hover:text-slate-200 text-sm font-bold cursor-pointer"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCrear} className="space-y-3">
                <input 
                  type="text" 
                  placeholder="Ej: Recursos Humanos"
                  value={nuevoNombre}
                  onChange={(e) => setNuevoNombre(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
                  autoFocus
                />
                
                <div className="flex justify-end gap-2 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setShowCreateModal(false)}
                    className="px-3.5 py-1.5 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-700 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    disabled={loading}
                    className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    {loading ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

window.ModalDepartamentos = ModalDepartamentos;
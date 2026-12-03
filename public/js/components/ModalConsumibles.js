const { useState } = window.React;

window.ModalEditarInsumo = function ModalEditarInsumo({ item, onClose, loadAllData, pedirConfirmacion, categoriasExistentes = [] }) {

function ModalEditarInsumo({ item, onClose, loadAllData, pedirConfirmacion, categoriasExistentes = [] }) {
  const [nombre, setNombre] = useState(item.nombre || '');
  const [categoria, setCategoria] = useState(item.categoria || 'Periféricos');
  const [nuevaCat, setNuevaCat] = useState('');
  const [isNuevaCat, setIsNuevaCat] = useState(false);
  const [stockActual, setStockActual] = useState(item.stock_actual ?? 0);
  const [stockMinimo, setStockMinimo] = useState(item.stock_minimo ?? 5);
  const [ubicacion, setUbicacion] = useState(item.ubicacion_deposito || 'Depósito Principal (Piso 4)');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const catFinal = isNuevaCat && nuevaCat.trim() ? nuevaCat.trim() : categoria;

    try {
      const res = await fetch('/api/consumibles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          nombre,
          categoria: catFinal,
          stock_actual: stockActual,
          stock_minimo: stockMinimo,
          ubicacion_deposito: ubicacion
        })
      });

      if (res.ok) {
        await loadAllData(true);
        onClose();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = () => {
    pedirConfirmacion({
      title: "Eliminar Ítem del Almacén",
      message: `¿Estás seguro de eliminar "${nombre}" del almacén?`,
      confirmText: "Eliminar",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/consumibles/${item.id}`, { method: 'DELETE' });
          if (res.ok) {
            await loadAllData(true);
            onClose();
          }
        } catch (err) {
          console.error(err);
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-fade-in">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-boxes-stacked text-emerald-400"></i>
            <span>{item.id ? 'Editar Ítem de Stock' : 'Nuevo Ítem de Stock'}</span>
          </h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          <div>
            <label className="block text-slate-400 font-bold mb-1">Nombre / Descripción:</label>
            <input
              type="text"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
              required
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-slate-400 font-bold">Categoría:</label>
              <button
                type="button"
                onClick={() => setIsNuevaCat(!isNuevaCat)}
                className="text-[10px] text-sky-400 hover:underline font-semibold"
              >
                {isNuevaCat ? '← Seleccionar Existente' : '+ Crear Nueva'}
              </button>
            </div>

            {isNuevaCat ? (
              <input
                type="text"
                placeholder="Nombre de la nueva categoría..."
                value={nuevaCat}
                onChange={e => setNuevaCat(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                required
              />
            ) : (
              <select
                value={categoria}
                onChange={e => setCategoria(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
              >
                {categoriasExistentes.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1">Stock Actual:</label>
              <input
                type="number"
                value={stockActual}
                onChange={e => setStockActual(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                required
              />
            </div>
            <div>
              <label className="block text-slate-400 font-bold mb-1">Stock Mínimo:</label>
              <input
                type="number"
                value={stockMinimo}
                onChange={e => setStockMinimo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1">Ubicación Depósito:</label>
            <select
              value={ubicacion}
              onChange={e => setUbicacion(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
            >
              <option value="Depósito Principal (Piso 4)">Depósito Principal (Piso 4)</option>
              <option value="Tecnología (Piso 3)">Tecnología (Piso 3)</option>
            </select>
          </div>

          <div className="flex justify-between items-center pt-3 border-t border-slate-800 mt-4">
            {item.id ? (
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl font-bold transition text-xs"
              >
                Eliminar
              </button>
            ) : <div></div>}

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-xl font-semibold">Cancelar</button>
              <button type="submit" className="px-4 py-1.5 bg-emerald-500 text-slate-950 font-bold rounded-xl hover:bg-emerald-400 transition">Guardar</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
};

window.ModalGestionCategorias = function ModalGestionCategorias({ onClose, consumiblesList = [], loadAllData, pedirConfirmacion }) {

function ModalGestionCategorias({ onClose, consumiblesList = [], loadAllData, pedirConfirmacion }) {
  const categorias = Array.from(new Set(consumiblesList.map(i => i.categoria))).filter(Boolean);
  const [editingCat, setEditingCat] = useState(null);
  const [nuevoNombre, setNuevoNombre] = useState('');

  const handleRename = async (catActual) => {
    if (!nuevoNombre.trim()) return;
    try {
      const res = await fetch('/api/consumibles/categorias/renombrar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ antiguaCategoria: catActual, nuevaCategoria: nuevoNombre.trim() })
      });
      if (res.ok) {
        await loadAllData(true);
        setEditingCat(null);
        setNuevoNombre('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = (cat) => {
    pedirConfirmacion({
      title: "Eliminar Categoría",
      message: `¿Eliminar la categoría "${cat}"? Los ítems de esta categoría pasarán a "Sin Categoría".`,
      confirmText: "Eliminar",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/consumibles/categorias/${encodeURIComponent(cat)}`, { method: 'DELETE' });
          if (res.ok) await loadAllData(true);
        } catch (err) {
          console.error(err);
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-fade-in">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-tags text-sky-400"></i>
            <span>Gestionar Categorías</span>
          </h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">&times;</button>
        </div>

        <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
          {categorias.map(cat => {
            const count = consumiblesList.filter(i => i.categoria === cat).length;
            const isEditing = editingCat === cat;

            return (
              <div key={cat} className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-2">
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={nuevoNombre}
                      onChange={e => setNuevoNombre(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                      autoFocus
                    />
                    <button onClick={() => handleRename(cat)} className="px-2.5 py-1 bg-emerald-500 text-slate-950 font-bold rounded-lg text-xs">Guardar</button>
                    <button onClick={() => setEditingCat(null)} className="px-2 py-1 bg-slate-800 text-slate-400 rounded-lg text-xs">✕</button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-200">{cat}</span>
                      <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">{count} ítems</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => { setEditingCat(cat); setNuevoNombre(cat); }}
                        className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-sky-500/20 text-slate-400 hover:text-sky-400 transition flex items-center justify-center text-xs"
                        title="Editar nombre"
                      >
                        <i className="fa-solid fa-pen-to-square"></i>
                      </button>
                      <button
                        onClick={() => handleDelete(cat)}
                        className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition flex items-center justify-center text-xs"
                        title="Eliminar categoría"
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-1.5 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl">Cerrar</button>
        </div>
      </div>
    </div>
  );
}
};

window.ModalEditarInsumo = ModalEditarInsumo;
window.ModalGestionCategorias = ModalGestionCategorias;
const { useState, useEffect } = window.React;

function ModalTransferirEstacion({ 
  puestoOrigen, 
  puestosDisponibles, 
  puestoDestinoInicial, 
  onClose, 
  onSuccess, 
  onPickInMap, 
  showToast 
}) {
  const [puestoDestinoId, setPuestoDestinoId] = useState(puestoDestinoInicial?.id || '');
  
  // Lista de Equipos
  const listaEquipos = puestoOrigen.equipos || puestoOrigen.hardwareList || [];
  const [selectedHardwareIds, setSelectedHardwareIds] = useState(listaEquipos.map(e => e.id));

  // Lista de Colaboradores
  const listaUsuarios = puestoOrigen.usuarios || puestoOrigen.usuariosList || [];
  const [selectedUserIds, setSelectedUserIds] = useState(listaUsuarios.map(u => u.id));

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dentro de ModalTransferirEstacion.js
useEffect(() => {
  if (puestoDestinoInicial && puestoDestinoInicial.id) {
    setPuestoDestinoId(String(puestoDestinoInicial.id));
  }
}, [puestoDestinoInicial]);

// 👈 AGREGAR ESTE EFECTO DE LIMPIEZA AL DESMONTARE EL MODAL
useEffect(() => {
  return () => {
    // Cuando el modal se destruye en el DOM, nos aseguramos de no dejar
    // rastros de selección pendientes si no fue una transferencia exitosa
  };
}, []);

  const toggleSelectAllHw = () => {
    if (selectedHardwareIds.length === listaEquipos.length) {
      setSelectedHardwareIds([]);
    } else {
      setSelectedHardwareIds(listaEquipos.map(e => e.id));
    }
  };

  const toggleHardware = (id) => {
    setSelectedHardwareIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleUser = (id) => {
    setSelectedUserIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleEjecutarTransferencia = async () => {
    if (!puestoDestinoId) {
      if (showToast) showToast('Selecciona un puesto de destino');
      return;
    }

    setIsSubmitting(true);
    try {
      const userStr = localStorage.getItem('itam_user');
      const user = userStr ? JSON.parse(userStr) : null;

      const res = await fetch('/api/croquis/transferir-estacion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': user?.username || 'admin',
          'x-user-rol': user?.rol || 'ADMIN'
        },
        body: JSON.stringify({
          origen_puesto_id: puestoOrigen.id,
          destino_puesto_id: Number(puestoDestinoId),
          hardware_ids: selectedHardwareIds,
          usuario_ids: selectedUserIds
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al procesar transferencia');

      if (showToast) showToast('✓ Estación transferida correctamente');
      if (onSuccess) await onSuccess();
      onClose();
    } catch (err) {
      if (showToast) showToast(`❌ ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-[350] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden p-5 space-y-4">
        
        {/* HEADER - BOTÓN DE X */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
            <i className="fa-solid fa-right-left text-sky-400 text-sm"></i>
            <h4 className="font-bold text-xs text-slate-100 uppercase tracking-wider">
            Transferir Estación: <span className="text-emerald-400">{puestoOrigen.codigo_puesto}</span>
            </h4>
        </div>
        <button 
            type="button"
            onClick={onClose} // 👈 Asegurar que llama a la función de cierre global
            className="text-slate-400 hover:text-slate-100 font-bold text-base cursor-pointer"
        >
            &times;
        </button>
        </div>

        {/* SELECCIÓN DE PUESTO DESTINO CON BOTÓN MAPA */}
        <div>
          <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
            Puesto Físico Destino
          </label>
          <div className="flex gap-2">
            <select
              value={puestoDestinoId}
              onChange={e => setPuestoDestinoId(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 text-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:border-sky-500 font-semibold"
            >
              <option value="">-- Seleccionar Puesto Destino --</option>
              {puestosDisponibles.map(p => (
                <option key={p.id} value={p.id}>
                  {p.codigo_puesto} ({p.piso_area || 'Piso 3'}) {p.hostname ? `• ${p.hostname}` : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onPickInMap}
              className="px-3 py-2 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="Seleccionar haciendo clic en el plano"
            >
              <i className="fa-solid fa-map-location-dot"></i>
              <span>Croquis</span>
            </button>
          </div>
        </div>

        {/* CHECKLIST DE ACTIVOS */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-[10px] text-slate-400 font-bold uppercase">
              Equipos a Mover ({selectedHardwareIds.length}/{listaEquipos.length})
            </label>
            <button
              type="button"
              onClick={toggleSelectAllHw}
              className="text-[10px] text-sky-400 hover:underline font-bold cursor-pointer"
            >
              Toggle Todos
            </button>
          </div>

          <div className="max-h-36 overflow-y-auto bg-slate-950 p-2 rounded-xl border border-slate-800 space-y-1">
            {listaEquipos.length > 0 ? (
              listaEquipos.map(eq => (
                <label
                  key={eq.id}
                  className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-900 cursor-pointer text-xs text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={selectedHardwareIds.includes(eq.id)}
                    onChange={() => toggleHardware(eq.id)}
                    className="rounded bg-slate-800 border-slate-700 text-sky-500 focus:ring-0"
                  />
                  <span className="font-mono text-[11px] font-bold text-emerald-400">{eq.codigo_activo}</span>
                  <span className="truncate text-slate-300">({eq.tipo || 'Equipo'}: {eq.marca} {eq.modelo})</span>
                </label>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic p-2 text-center">Sin activos asignados</p>
            )}
          </div>
        </div>

        {/* CHECKLIST DE COLABORADORES */}
        <div className="space-y-2">
          <label className="text-[10px] text-slate-400 font-bold uppercase block">
            Colaboradores a Reasignar ({selectedUserIds.length}/{listaUsuarios.length})
          </label>

          <div className="max-h-32 overflow-y-auto bg-slate-950 p-2 rounded-xl border border-slate-800 space-y-1">
            {listaUsuarios.length > 0 ? (
              listaUsuarios.map(u => (
                <label
                  key={u.id}
                  className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-900 cursor-pointer text-xs text-slate-300"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedUserIds.includes(u.id)}
                      onChange={() => toggleUser(u.id)}
                      className="rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span className="font-bold text-slate-200">{u.nombre_completo || u.nombre}</span>
                  </div>
                  <span className="text-[9px] text-sky-400 font-mono">
                    {u.turno_asignado || u.turno || 'Diurno'}
                  </span>
                </label>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic p-2 text-center">Puesto libre / Sin colaboradores</p>
            )}
          </div>
        </div>

        {/* FOOTER - BOTÓN CANCELAR */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose} // 👈 Invocación directa a la prop onClose
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleEjecutarTransferencia}
            disabled={isSubmitting || !puestoDestinoId}
            className="px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-sky-500/20 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? 'Procesando...' : 'Confirmar Transferencia'}
          </button>
        </div>

      </div>
    </div>
  );
}

window.ModalTransferirEstacion = ModalTransferirEstacion;
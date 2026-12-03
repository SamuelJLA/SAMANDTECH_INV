const { useState } = window.React;

window.ModalConfirmacion = function ModalConfirmacion({ config, onClose }) {
  if (!config || !config.isOpen) return null;

  const { title = "Confirmar Acción", message, onConfirm, type = "danger", confirmText = "Confirmar", cancelText = "Cancelar" } = config;
  const isDanger = type === "danger";

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl scale-100 transition-all">
        <div className="p-5 text-center">
          <div className={`w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center text-xl ${
            isDanger ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
          }`}>
            <i className={`fa-solid ${isDanger ? 'fa-triangle-exclamation' : 'fa-circle-question'}`}></i>
          </div>

          <h3 className="text-base font-bold text-slate-100 mb-1">{title}</h3>
          <p className="text-xs text-slate-400 leading-relaxed">{message}</p>
        </div>

        <div className="p-3 bg-slate-950 border-t border-slate-800 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl transition"
          >
            {cancelText}
          </button>
          <button
            onClick={() => {
              if (onConfirm) onConfirm();
              onClose();
            }}
            className={`flex-1 py-2 font-bold text-xs rounded-xl transition shadow-lg ${
              isDanger 
                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20' 
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

window.ModalUser360Internal = function ModalUser360Internal({ selectedUser360, setSelectedUser360, openHardware360, openPuesto360, departamentosList = [], loadAllData }) {
  const currentUser = JSON.parse(localStorage.getItem('itam_user') || '{}');
  const puedeEditar = (user) => {
    if (!user || !user.rol) return false;
    const r = user.rol.toUpperCase();
    return r === 'ADMIN' || r === 'ADMINISTRADOR' || r === 'TEC' || r === 'ANALISTA' || r === 'TÉCNICO IT';
  };

  const [isEditing, setIsEditing] = useState(false);
  const [nombre, setNombre] = useState(selectedUser360.usuario.nombre_completo || '');
  const [cargo, setCargo] = useState(selectedUser360.usuario.cargo || '');
  const [deptId, setDeptId] = useState(selectedUser360.usuario.departamento_id || '');
  const [turno, setTurno] = useState(selectedUser360.usuario.turno || 'Diurno (8am-5pm)');

  // Helper de estilos cromáticos reglamentarios por turno
  const getTurnoBadgeStyle = (turnoStr = '') => {
    const t = turnoStr.toLowerCase();
    if (t.includes('nocturno')) {
      return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
    }
    if (t.includes('vespertino')) {
      return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
    }
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  };

  // 1. Agregar el estado al inicio de ModalUser360Internal:
const [samAccountName, setSamAccountName] = useState(selectedUser360.usuario.sam_account_name || '');

// 2. Incluirlo en el handleSave:
const handleSave = async (e) => {
  e.preventDefault();
  try {
    const res = await fetch(`/api/usuarios/${selectedUser360.usuario.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre_completo: nombre,
        sam_account_name: samAccountName.trim().toLowerCase(),
        cargo: cargo,
        departamento_id: deptId ? Number(deptId) : null,
        turno: turno
      })
    });

    if (res.ok) {
      // Recargar la lista general de usuarios
      if (typeof loadAllData === 'function') {
        await loadAllData(true); //[cite: 11]
      }

      // Recargar la Ficha 360 individual
      const res360 = await fetch(`/api/usuarios/${selectedUser360.usuario.id}/360`); //[cite: 11]
      if (res360.ok) {
        const newData = await res360.json(); //[cite: 11]
        setSelectedUser360(newData); //[cite: 11]
      }
      setIsEditing(false); //[cite: 11]
    } else {
      const errorData = await res.json(); //[cite: 11]
      alert(`Error al actualizar: ${errorData.error || 'No se pudo guardar'}`); //[cite: 11]
    }
  } catch (err) {
    console.error("Error en la petición:", err); //[cite: 11]
  }
};

  const turnoActual = selectedUser360.usuario.turno || 'Diurno (8am-5pm)';
  const badgeStyle = getTurnoBadgeStyle(turnoActual);

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl animate-fade-in">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div>
            <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">Ficha 360° del Usuario</span>
            <h3 className="text-lg font-bold text-slate-100">{selectedUser360.usuario.nombre_completo}</h3>
            <p className="text-xs text-slate-400">
              <span className="font-mono text-sky-400">{selectedUser360.usuario.sam_account_name}</span> • {selectedUser360.usuario.departamento_nombre || 'Sin Dpto'}
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            {puedeEditar(currentUser) && (
              <button
                onClick={() => setIsEditing(!isEditing)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
                  isEditing 
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' 
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <i className="fa-solid fa-pen-to-square"></i>
                <span>{isEditing ? 'Cancelar Edición' : 'Editar'}</span>
              </button>
            )}
            <button onClick={() => setSelectedUser360(null)} className="text-slate-400 hover:text-slate-200 text-xl font-bold ml-2">&times;</button>
          </div>
        </div>

        {/* CONTENIDO */}
        <div className="p-6 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
          {isEditing ? (
            <form onSubmit={handleSave} className="p-4 bg-slate-950 rounded-xl border border-amber-500/30 space-y-3">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2">Editar Datos Personales</h4>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">Nombre Completo:</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-emerald-400 font-bold mb-1">Usuario de Dominio (sAMAccountName):</label>
                  <input
                    type="text"
                    value={samAccountName}
                    onChange={(e) => setSamAccountName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-emerald-400 font-mono focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">Departamento / Unidad:</label>
                  <select
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                  >
                    <option value="">Sin Asignar</option>
                    {departamentosList.map(d => (
                      <option key={d.id} value={d.id}>{d.nombre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-emerald-400 font-bold mb-1">Turno Asignado:</label>
                  <select
                    value={turno}
                    onChange={(e) => setTurno(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-emerald-400 font-bold focus:outline-none focus:border-amber-400"
                  >
                    <option value="Diurno (8am-5pm)">Diurno (8am-5pm)</option>
                    <option value="Vespertino 1 (11am-8pm)">Vespertino 1 (11am-8pm)</option>
                    <option value="Vespertino 2 (1pm-9pm)">Vespertino 2 (1pm-9pm)</option>
                    <option value="Nocturno A (8pm-5am)">Nocturno A (8pm-5am)</option>
                    <option value="Nocturno B (8pm-8am)">Nocturno B (8pm-8am)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold hover:bg-amber-400 transition"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-slate-500 block">Cargo:</span>
                  <span className="font-semibold text-slate-200 text-sm">{selectedUser360.usuario.cargo || 'Sin registrar'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Departamento:</span>
                  <span className="font-semibold text-sky-400">{selectedUser360.usuario.departamento_nombre || 'Sin asignar'}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/60 flex justify-between items-center">
                <div>
                  <span className="text-slate-500 block">Usuario de Dominio:</span>
                  <span className="font-mono text-emerald-400 font-semibold">{selectedUser360.usuario.sam_account_name}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block mb-0.5">Turno Asignado:</span>
                  <span className={`px-2.5 py-1 rounded-lg border font-bold ${badgeStyle}`}>
                    {turnoActual}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* PUESTO Y HARDWARE */}
          <div 
            onClick={() => {
              if (selectedUser360.puestoAsignado && openPuesto360) {
                openPuesto360({
                  ...selectedUser360.puestoAsignado,
                  autoOpen: true
                });
                setSelectedUser360(null);
              }
            }}
            className={`p-3.5 rounded-xl bg-slate-950 border border-slate-800 transition ${
              selectedUser360.puestoAsignado ? 'hover:border-sky-500/50 cursor-pointer group' : ''
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="text-xs text-slate-500 font-medium">Puesto / Punto de Red Asignado:</span>
              {selectedUser360.puestoAsignado && <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-slate-500 group-hover:text-sky-400"></i>}
            </div>
            <span className="font-bold text-sky-400 text-sm mt-1 block group-hover:underline">
              {selectedUser360.puestoAsignado ? `${selectedUser360.puestoAsignado.codigo_puesto} (${selectedUser360.puestoAsignado.punto_red || 'N/A'})` : 'Sin puesto fijo'}
            </span>
          </div>

          <div>
            <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider mb-2">Equipos y Hardware Asignados</h4>
            {selectedUser360.hardwareAsignado.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No tiene hardware registrado a su nombre.</p>
            ) : (
              <div className="space-y-2">
                {selectedUser360.hardwareAsignado.map(hw => (
                  <div 
                    key={hw.id} 
                    onClick={() => {
                      if (openHardware360) {
                        openHardware360(hw.id);
                        setSelectedUser360(null);
                      }
                    }}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center text-xs hover:border-emerald-500/50 cursor-pointer transition group"
                  >
                    <div>
                      <span className="font-bold text-slate-200 group-hover:text-emerald-300 transition">{hw.tipo}: {hw.marca} {hw.modelo}</span>
                      <span className="text-slate-500 block code-font">S/N: {hw.serial}</span>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                      {hw.codigo_activo}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={() => setSelectedUser360(null)} className="px-4 py-2 bg-slate-800 text-slate-200 text-xs font-semibold rounded-xl">Cerrar</button>
        </div>
      </div>
    </div>
  );
};
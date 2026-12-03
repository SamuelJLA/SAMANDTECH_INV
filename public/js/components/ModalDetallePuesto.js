const { useState, useEffect } = window.React;

function ModalDetallePuesto({ 
  puesto, 
  onClose, 
  openHardware360, 
  openUser360, 
  usuariosList = [], 
  hardwareList = [], 
  loadAllData 
}) {
  if (!puesto) return null;

  const currentUser = JSON.parse(localStorage.getItem('itam_user') || '{}');
  
  // Validar si es un usuario que puede editar el modal en general
  const puedeEditar = (user) => {
    if (!user || !user.rol) return false;
    const r = user.rol.toUpperCase();
    return r === 'ADMIN' || r === 'ADMINISTRADOR' || r === 'TEC' || r === 'ANALISTA' || r === 'TÉCNICO IT';
  };

  // 👈 NUEVA REGLA: Solo los Administradores pueden cambiar el ID / Código del puesto
  const esAdmin = (currentUser.rol || '').toUpperCase() === 'ADMIN' || (currentUser.rol || '').toUpperCase() === 'ADMINISTRADOR';

  const [isEditing, setIsEditing] = useState(false);
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [showHwPicker, setShowHwPicker] = useState(false);

  // Estados de edición del puesto
  const [codigoPuesto, setCodigoPuesto] = useState(puesto.codigo_puesto || '');
  const [puntoRed, setPuntoRed] = useState(puesto.punto_red || '');
  const [pisoArea, setPisoArea] = useState(puesto.piso_area || 'Piso 3');

  // Equipos y Colaboradores vinculados al puesto
  const [equiposPuesto, setEquiposPuesto] = useState([]);
  const [usuariosMultiturno, setUsuariosMultiturno] = useState([]);

  // Copias de Respaldo para poder Cancelar sin modificar la BD
  const [equiposOriginales, setEquiposOriginales] = useState([]);
  const [usuariosOriginales, setUsuariosOriginales] = useState([]);

  const fetchDetalleCompleto = async () => {
    try {
      const res = await fetch(`/api/croquis/puesto/${puesto.id}/detalle`);
      if (res.ok) {
        const data = await res.json();
        const hwList = data.hardware || [];
        const uList = Array.isArray(data.usuarios) ? data.usuarios : [];

        setEquiposPuesto(hwList);
        setEquiposOriginales(hwList);

        setUsuariosMultiturno(uList);
        setUsuariosOriginales(uList);
      }
    } catch (err) {
      console.error("Error cargando equipos del puesto:", err);
    }
  };

  useEffect(() => {
    if (puesto && puesto.id) {
      setCodigoPuesto(puesto.codigo_puesto || '');
      setPuntoRed(puesto.punto_red || '');
      setPisoArea(puesto.piso_area || 'Piso 3');
      fetchDetalleCompleto();
    }
  }, [puesto]);

  const handleUserClick = (uTarget) => {
    if (!uTarget?.id && !puesto.usuario_id) return;
    const targetId = uTarget?.id || puesto.usuario_id;
    if (targetId && openUser360) {
      onClose();
      openUser360(targetId);
    }
  };

  // RESTAURAR ESTADO AL CANCELAR LA EDICIÓN
  const handleCancelarEdicion = () => {
    setCodigoPuesto(puesto.codigo_puesto || '');
    setPuntoRed(puesto.punto_red || '');
    setPisoArea(puesto.piso_area || 'Piso 3');
    setEquiposPuesto([...equiposOriginales]);
    setUsuariosMultiturno([...usuariosOriginales]);
    setIsEditing(false);
  };

  // GUARDAR TODOS LOS CAMBIOS DE GOLPE AL PRESIONAR "GUARDAR CAMBIOS"
  const handleSavePuesto = async (e) => {
    e.preventDefault();
    try {
      const userStr = localStorage.getItem('itam_user');
      const user = userStr ? JSON.parse(userStr) : null;
      const userNameHeader = user?.username || currentUser?.username || 'admin';
      const userRolHeader = user?.rol || currentUser?.rol || 'ADMIN';

      const primerUsuarioId = usuariosMultiturno.length > 0 ? usuariosMultiturno[0].id : null;

      // 1. Actualizar Datos Generales del Puesto en la BD
      const resPuesto = await fetch(`/api/croquis/puesto/${puesto.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-name': userNameHeader,
          'x-user-rol': userRolHeader
        },
        body: JSON.stringify({
          codigo_puesto: codigoPuesto.trim(),
          punto_red: puntoRed ? puntoRed.trim() : null,
          piso_area: pisoArea,
          usuario_id: primerUsuarioId
        })
      });

      if (!resPuesto.ok) {
        const errData = await resPuesto.json();
        alert(`Error al guardar datos del puesto: ${errData.error || 'Acceso denegado'}`);
        return;
      }

      // 2. Procesar Usuarios Liberados (Desvinculados)
      const usuariosRemovidos = usuariosOriginales.filter(uOrig => !usuariosMultiturno.some(u => Number(u.id) === Number(uOrig.id)));
      for (const uRem of usuariosRemovidos) {
        await fetch(`/api/croquis/puesto/${puesto.id}/usuario/${uRem.id}`, {
          method: 'DELETE',
          headers: { 
            'Content-Type': 'application/json',
            'x-user-name': userNameHeader,
            'x-user-rol': userRolHeader
          }
        });
      }

      // 3. Procesar Usuarios Agregados
      const usuariosNuevos = usuariosMultiturno.filter(u => !usuariosOriginales.some(uOrig => Number(uOrig.id) === Number(u.id)));
      const pcPrincipal = equiposPuesto.find(h => h.tipo === 'Desktop' || h.tipo === 'Laptop') || equiposPuesto[0];
      
      for (const uNuevo of usuariosNuevos) {
        if (pcPrincipal) {
          await fetch(`/api/hardware/${pcPrincipal.id}`, {
            method: 'PUT',
            headers: { 
              'Content-Type': 'application/json',
              'x-user-name': userNameHeader,
              'x-user-rol': userRolHeader
            },
            body: JSON.stringify({
              ...pcPrincipal,
              usuario_id: Number(uNuevo.id),
              puesto_id: Number(puesto.id),
              estado: 'Asignado'
            })
          });
        }
      }

      // 4. Procesar Equipos Desvinculados
      const equiposDesvinculados = equiposOriginales.filter(hwOrig => !equiposPuesto.some(hw => Number(hw.id) === Number(hwOrig.id)));
      for (const hwDesv of equiposDesvinculados) {
        await fetch(`/api/hardware/${hwDesv.id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'x-user-name': userNameHeader,
            'x-user-rol': userRolHeader
          },
          body: JSON.stringify({
            ...hwDesv,
            puesto_id: null,
            usuario_id: null,
            estado: 'En Stock'
          })
        });
      }

      // 5. Procesar Equipos Vinculados
      const equiposNuevos = equiposPuesto.filter(hw => !equiposOriginales.some(hwOrig => Number(hwOrig.id) === Number(hw.id)));
      for (const hwNuevo of equiposNuevos) {
        await fetch(`/api/hardware/${hwNuevo.id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'x-user-name': userNameHeader,
            'x-user-rol': userRolHeader
          },
          body: JSON.stringify({
            puesto_id: Number(puesto.id),
            estado: 'Asignado',
            usuario_id: primerUsuarioId
          })
        });
      }

      // Sincronizar y recargar estado global
      await fetchDetalleCompleto();
      if (loadAllData) await loadAllData(true);
      setIsEditing(false);

    } catch (err) {
      console.error("Error actualizando puesto:", err);
      alert("Error inesperado al guardar los cambios.");
    }
  };

  // ACCIONES EN MEMORIA TEMPORAL (LOCAL)
  const handleAgregarUsuarioLocal = (uId) => {
    if (!uId) return;
    const usrEncontrado = usuariosList.find(u => Number(u.id) === Number(uId));
    if (usrEncontrado) {
      if (!usuariosMultiturno.some(u => Number(u.id) === Number(uId))) {
        setUsuariosMultiturno(prev => [...prev, usrEncontrado]);
      }
    }
    setShowUserPicker(false);
  };

  const handleLiberarUsuarioLocal = (uTargetId) => {
    setUsuariosMultiturno(prev => prev.filter(u => Number(u.id) !== Number(uTargetId)));
  };

  const handleVincularEquipoLocal = (hwId) => {
    if (!hwId) return;
    const hwEncontrado = hardwareList.find(h => Number(h.id) === Number(hwId));
    if (hwEncontrado) {
      if (!equiposPuesto.some(h => Number(h.id) === Number(hwId))) {
        setEquiposPuesto(prev => [...prev, hwEncontrado]);
      }
    }
    setShowHwPicker(false);
  };

  const handleDesvincularEquipoLocal = (hw) => {
    setEquiposPuesto(prev => prev.filter(h => Number(h.id) !== Number(hw.id)));
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl animate-fade-in">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center text-lg">
              <i className="fa-solid fa-desktop"></i>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">Ficha de Puesto</span>
              <h3 className="text-base font-bold text-slate-100">{codigoPuesto || puesto.codigo_puesto} ({pisoArea || 'Piso 3'})</h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {puedeEditar(currentUser) && (
              <button
                type="button"
                onClick={() => {
                  if (isEditing) handleCancelarEdicion();
                  else setIsEditing(true);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                  isEditing 
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' 
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <i className="fa-solid fa-pen-to-square"></i>
                <span>{isEditing ? 'Viendo Ficha' : 'Editar Puesto'}</span>
              </button>
            )}
            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold ml-2 cursor-pointer">&times;</button>
          </div>
        </div>

        {/* CONTENIDO */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">

          {isEditing ? (
            <form onSubmit={handleSavePuesto} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-950 rounded-xl border border-amber-500/30">
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">
                    Código / ID de Puesto {!esAdmin && <span className="text-[10px] text-rose-400 font-normal">(Solo Admin)</span>}
                  </label>
                  <input
                    type="text"
                    value={codigoPuesto}
                    disabled={!esAdmin} // 👈 Deshabilitado si no es Admin
                    onChange={(e) => setCodigoPuesto(e.target.value)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs font-mono font-bold transition focus:outline-none ${
                      !esAdmin
                        ? 'bg-slate-800/50 border border-slate-700/50 text-slate-500 cursor-not-allowed select-none'
                        : 'bg-slate-900 border border-slate-800 text-amber-400 focus:border-amber-400'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">Punto de Red / Jack:</label>
                  <input
                    type="text"
                    value={puntoRed}
                    onChange={(e) => setPuntoRed(e.target.value)}
                    placeholder="Ej. PTR-302"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400 font-mono"
                  />
                </div>
              </div>

              {/* LISTA DE COLABORADORES EN MODO EDICIÓN */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="block text-[11px] text-emerald-400 font-bold">
                    <i className="fa-solid fa-users mr-1"></i>Colaborador(es) Asignados ({usuariosMultiturno.length}):
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUserPicker(true)}
                    className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    <i className="fa-solid fa-plus text-[10px]"></i>
                    <span>Agregar Colaborador</span>
                  </button>
                </div>

                {usuariosMultiturno.length > 0 ? (
                  <div className="space-y-2">
                    {usuariosMultiturno.map((u, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-900 border border-slate-800 rounded-xl">
                        <div>
                          <span className="text-xs font-bold text-slate-200 block">
                            {u.nombre_completo || u.nombre}
                          </span>
                          <span className="text-[10px] text-sky-400 font-mono block">
                            {u.sam_account_name || 'N/A'} • ({u.turno_asignado || u.turno || 'Diurno'})
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLiberarUsuarioLocal(u.id)}
                          className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold transition cursor-pointer"
                          title="Desvincular usuario localmente"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic py-2 text-center">Puesto Desocupado / Sin Usuarios Asignados</p>
                )}
              </div>

              {/* LISTA DE ACTIVOS EN MODO EDICIÓN */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-plug"></i>
                    <span>Gestión de Equipamiento ({equiposPuesto.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHwPicker(true)}
                    className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    <i className="fa-solid fa-plus text-[10px]"></i>
                    <span>Vincular Equipo</span>
                  </button>
                </div>

                {equiposPuesto.length > 0 ? (
                  <div className="space-y-2">
                    {equiposPuesto.map(hw => (
                      <div key={hw.id} className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
                        <div className="truncate">
                          <span className="font-mono text-emerald-400 font-bold text-xs mr-2">{hw.codigo_activo}</span>
                          <span className="text-xs font-bold text-slate-200">{hw.tipo}: {hw.marca} {hw.modelo}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDesvincularEquipoLocal(hw)}
                          className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                          title="Desvincular del puesto"
                        >
                          <i className="fa-solid fa-link-slash"></i>
                          <span>Desvincular</span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic py-2 text-center">No hay equipo vinculado a este puesto.</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleCancelarEdicion}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
                  <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-network-wired"></i>
                    <span>Red e Identificación</span>
                  </span>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Punto de Red / Jack:</span>
                    <span className="font-mono font-bold text-slate-200 text-xs">{puesto.punto_red || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Dirección IP:</span>
                    <span className="font-mono font-bold text-slate-200 text-xs">{puesto.ip_address || 'Sin IP'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Hostname:</span>
                    <span className="font-mono font-bold text-sky-400 text-xs">{puesto.hostname || 'Sin Host'}</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-users"></i>
                    <span>Colaborador(es) Asignados ({usuariosMultiturno.length})</span>
                  </span>

                  {usuariosMultiturno.length > 0 ? (
                    <div className="space-y-1.5 pt-1">
                      {usuariosMultiturno.map((u, i) => (
                        <div 
                          key={i}
                          onClick={() => handleUserClick(u)}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition group"
                        >
                          <div className="flex items-center gap-2">
                            <i className="fa-solid fa-user text-xs text-emerald-400"></i>
                            <span className="font-bold text-xs text-slate-100 group-hover:text-emerald-300">
                              {u.nombre_completo || u.nombre}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="pt-2 text-slate-500 italic text-xs">
                      Puesto disponible (Sin usuario asignado)
                    </div>
                  )}
                </div>
              </div>

              {/* EQUIPAMIENTO Y PERIFÉRICOS */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-plug text-sky-400"></i>
                    <span>Equipamiento y Periféricos ({equiposPuesto.length})</span>
                  </span>
                </div>

                {equiposPuesto.length > 0 ? (
                  <div className="space-y-2">
                    {equiposPuesto.map(hw => (
                      <div 
                        key={hw.id} 
                        className="p-3 bg-slate-900 border border-slate-800 hover:border-sky-500/50 hover:bg-sky-500/10 rounded-xl transition cursor-pointer group flex items-center justify-between gap-3 select-none"
                        onClick={() => {
                          if (openHardware360) {
                            onClose();
                            openHardware360(hw.id, { autoOpenBitacora: true });
                          }
                        }}
                        title="Haz clic para abrir la Bitácora de este activo"
                      >
                        <div className="flex items-center gap-3 truncate">
                          <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center text-xs font-bold shrink-0">
                            <i className="fa-solid fa-desktop"></i>
                          </div>

                          <div className="truncate">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-emerald-400 font-bold text-xs group-hover:underline">
                                {hw.codigo_activo}
                              </span>
                              <span className="text-xs font-bold text-slate-100 group-hover:text-sky-300 transition">
                                {hw.tipo}: {hw.marca} {hw.modelo}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                              S/N: {hw.serial || 'N/A'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-bold text-sky-400 uppercase bg-sky-500/20 px-2 py-0.5 rounded border border-sky-500/30 group-hover:bg-sky-500/30 transition flex items-center gap-1">
                            <span>Bitácora</span>
                            <i className="fa-solid fa-clock-rotate-left text-[9px]"></i>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic py-2 text-center">No hay equipo vinculado a este puesto.</p>
                )}
              </div>
            </>
          )}

        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer">
            Cerrar
          </button>
        </div>

      </div>

      {showUserPicker && (
        <ModalBuscarUsuarioPuesto
          usuariosList={usuariosList}
          onSelect={(uId) => handleAgregarUsuarioLocal(uId)}
          onClose={() => setShowUserPicker(false)}
        />
      )}

      {showHwPicker && (
        <ModalBuscarHardwareDisponibles
          hardwareList={hardwareList}
          onSelect={(hwId) => handleVincularEquipoLocal(hwId)}
          onClose={() => setShowHwPicker(false)}
        />
      )}

    </div>
  );
}

function ModalBuscarUsuarioPuesto({ usuariosList = [], onSelect, onClose }) {
  const [query, setQuery] = useState('');

  const filtrados = (usuariosList || []).filter(u => {
    if (!u) return false;
    const q = query.toLowerCase().trim();
    const nombre = (u.nombre_completo || u.nombre || '').toLowerCase();
    const sam = (u.sam_account_name || '').toLowerCase();
    return !q || nombre.includes(q) || sam.includes(q);
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[400]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <h4 className="text-sm font-bold text-slate-100">Seleccionar Usuario</h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>
        <div className="p-3 bg-slate-950 border-b border-slate-800">
          <input
            type="text"
            placeholder="Buscar usuario..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            autoFocus
          />
        </div>
        <div className="p-2 space-y-1 overflow-y-auto flex-1">
          {filtrados.map(u => (
            <button
              key={u.id}
              type="button"
              onClick={() => onSelect(u.id)}
              className="w-full p-2.5 rounded-xl border border-slate-800 bg-slate-950/40 hover:bg-slate-800 text-slate-200 transition text-left flex items-center justify-between cursor-pointer"
            >
              <div>
                <div className="font-bold text-xs">{u.nombre_completo || u.nombre}</div>
                <div className="text-[10px] text-slate-400 font-mono">{u.sam_account_name || 'N/A'}</div>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold">Asignar</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ModalBuscarHardwareDisponibles({ hardwareList = [], onSelect, onClose }) {
  const [query, setQuery] = useState('');

  const disponibles = (hardwareList || []).filter(h => {
    if (!h) return false;
    const q = query.toLowerCase().trim();
    const tag = (h.codigo_activo || '').toLowerCase();
    const marca = (h.marca || '').toLowerCase();
    const modelo = (h.modelo || '').toLowerCase();
    const coincide = !q || tag.includes(q) || marca.includes(q) || modelo.includes(q);
    return coincide && (h.estado === 'En Stock' || !h.puesto_id);
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[400]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-plus-circle text-emerald-400"></i>
            <span>Vincular Equipamiento en Stock</span>
          </h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>
        <div className="p-3 bg-slate-950 border-b border-slate-800">
          <input
            type="text"
            placeholder="Buscar por Tag, Marca o Modelo..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            autoFocus
          />
        </div>
        <div className="p-2 space-y-1 overflow-y-auto flex-1">
          {disponibles.length > 0 ? (
            disponibles.map(h => (
              <button
                key={h.id}
                type="button"
                onClick={() => onSelect(h.id)}
                className="w-full p-2.5 rounded-xl border border-slate-800 bg-slate-950/40 hover:bg-slate-800 text-left flex items-center justify-between text-xs transition cursor-pointer"
              >
                <div>
                  <span className="font-mono text-emerald-400 font-bold mr-2">{h.codigo_activo}</span>
                  <span className="font-bold text-slate-200">{h.tipo}:</span> {h.marca} {h.modelo}
                </div>
                <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">Seleccionar</span>
              </button>
            ))
          ) : (
            <p className="text-xs text-slate-500 italic text-center py-6">No hay equipos disponibles en Stock para asignar.</p>
          )}
        </div>
      </div>
    </div>
  );
}

window.ModalDetallePuesto = ModalDetallePuesto;
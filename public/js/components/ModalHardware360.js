// ModalHardware360.js

const { useState, useEffect, useMemo } = window.React;

function ModalHardware360({ 
  data, 
  onClose, 
  loadAllData, 
  openUser360, 
  openPuesto360, 
  openHardware360,
  usuariosList: usuariosListProp = [], 
  croquisPuestos: croquisPuestosProp = [],
  hardwareList: hardwareListProp = [],
  departamentosList = [],
  svgContent = '',
  pedirConfirmacion
}) {
  const currentUser = JSON.parse(localStorage.getItem('itam_user') || '{}');
  const puedeEditar = (user) => {
    if (!user || !user.rol) return false;
    const r = user.rol.toUpperCase();
    return r === 'ADMIN' || r === 'ADMINISTRADOR' || r === 'TEC' || r === 'ANALISTA' || r === 'TÉCNICO IT';
  };

  const [isEditing, setIsEditing] = useState(false);
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [showPuestoPicker, setShowPuestoPicker] = useState(false);
  const [showLineaPickerSlot, setShowLineaPickerSlot] = useState(null);
  const [showBitacora, setShowBitacora] = useState(() => Boolean(data?.autoOpenBitacora));
  const [showQrModal, setShowQrModal] = useState(false);
  
  const [toastMessage, setToastMessage] = useState(null);
  const [hw, setHw] = useState(data.hardware);

  // Fallbacks locales por si las props no vienen completas
  const [usuariosLocales, setUsuariosLocales] = useState(usuariosListProp);
  const [puestosLocales, setPuestosLocales] = useState(croquisPuestosProp);
  const [hardwareLocales, setHardwareLocales] = useState(hardwareListProp);
  const [dptosLocales, setDptosLocales] = useState(departamentosList);

  useEffect(() => {
    if (!usuariosListProp || usuariosListProp.length === 0) {
      fetch('/api/usuarios')
        .then(r => r.json())
        .then(res => setUsuariosLocales(Array.isArray(res) ? res : []))
        .catch(err => console.error("Error cargando usuarios:", err));
    } else {
      setUsuariosLocales(usuariosListProp);
    }

    if (!croquisPuestosProp || croquisPuestosProp.length === 0) {
      fetch('/api/croquis')
        .then(r => r.json())
        .then(res => setPuestosLocales(Array.isArray(res) ? res : []))
        .catch(err => console.error("Error cargando croquis:", err));
    } else {
      setPuestosLocales(croquisPuestosProp);
    }

    if (!hardwareListProp || hardwareListProp.length === 0) {
      fetch('/api/hardware')
        .then(r => r.json())
        .then(res => setHardwareLocales(Array.isArray(res) ? res : []))
        .catch(err => console.error("Error cargando hardware:", err));
    } else {
      setHardwareLocales(hardwareListProp);
    }

    if (!departamentosList || departamentosList.length === 0) {
      fetch('/api/departamentos')
        .then(r => r.json())
        .then(res => setDptosLocales(Array.isArray(res) ? res : []))
        .catch(err => console.error("Error cargando departamentos:", err));
    } else {
      setDptosLocales(departamentosList);
    }
  }, [usuariosListProp, croquisPuestosProp, hardwareListProp, departamentosList]);

  const parseSpecs = (specsStr) => {
    if (!specsStr) return {};
    try { return JSON.parse(specsStr); } catch (e) { return {}; }
  };

  const specsIniciales = parseSpecs(hw.especificaciones);
  const imei1Init = specsIniciales.imei1 || (hw.mac_address && !hw.mac_address.includes(':') ? hw.mac_address.split(',')[0] : '');
  const imei2Init = specsIniciales.imei2 || (hw.mac_address && hw.mac_address.includes(',') ? hw.mac_address.split(',')[1] : '');

  const mantInicial = (hw.especificaciones || '').includes('Proveedor Externo') ? 'Proveedor Externo' : 'Por Tecnología';

  const [marca, setMarca] = useState(hw.marca || '');
  const [modelo, setModelo] = useState(hw.modelo || '');
  const [serial, setSerial] = useState(hw.serial || '');
  const [imei1, setImei1] = useState(imei1Init || '');
  const [imei2, setImei2] = useState(imei2Init || '');
  const [linea1Id, setLinea1Id] = useState(specsIniciales.linea1_id || '');
  const [linea2Id, setLinea2Id] = useState(specsIniciales.linea2_id || '');
  const [iccid, setIccid] = useState(specsIniciales.iccid || '');

  const [hostname, setHostname] = useState(hw.hostname || '');
  const [ipAddress, setIpAddress] = useState(hw.ip_address || '');
  const [estado, setEstado] = useState(hw.estado || 'En Stock');
  const [depositoStock, setDepositoStock] = useState(hw.ubicacion || 'Depósito Principal (Piso 4)');

  const [mantenimientoTipo, setMantenimientoTipo] = useState(mantInicial);
  const [usuarioId, setUsuarioId] = useState(
    hw.departamento_id ? `DPTO_${hw.departamento_id}` : (hw.usuario_id || null)
  );
  const [puestoId, setPuestoId] = useState(hw.puesto_id || null);

  const [cpu, setCpu] = useState(hw.cpu || specsIniciales.cpu || '');
  const [ram, setRam] = useState(hw.ram || specsIniciales.ram || '');
  const [disco, setDisco] = useState(hw.disco || (specsIniciales.discos ? specsIniciales.discos.join(', ') : ''));

  useEffect(() => {
    if (data && data.hardware) {
      setHw(data.hardware);
      setEstado(data.hardware.estado || 'En Stock');
      setDepositoStock(data.hardware.ubicacion || 'Depósito Principal (Piso 4)');
      setUsuarioId(
        data.hardware.departamento_id 
          ? `DPTO_${data.hardware.departamento_id}` 
          : (data.hardware.usuario_id || null)
      );
      setPuestoId(data.hardware.puesto_id || null);

      if (data.autoOpenBitacora) {
        setShowBitacora(true);
      }

      const sp = parseSpecs(data.hardware.especificaciones);
      setImei1(sp.imei1 || (data.hardware.mac_address && !data.hardware.mac_address.includes(':') ? data.hardware.mac_address.split(',')[0] : ''));
      setImei2(sp.imei2 || (data.hardware.mac_address && data.hardware.mac_address.includes(',') ? data.hardware.mac_address.split(',')[1] : ''));
      setLinea1Id(sp.linea1_id || '');
      setLinea2Id(sp.linea2_id || '');
      setIccid(sp.iccid || '');
    }
  }, [data]);

  const esTelefono = hw.tipo === 'Teléfono';
  const esLinea = hw.tipo === 'Líneas';
  const esEquipoComputo = hw.tipo === 'Desktop' || hw.tipo === 'Laptop' || hw.codigo_activo?.includes('PC') || hw.codigo_activo?.includes('LP');

  const telefonoVinculado = esLinea ? (hardwareLocales || []).find(h => {
    if (h.tipo !== 'Teléfono' || !h.especificaciones) return false;
    try {
      const sp = JSON.parse(h.especificaciones);
      return Number(sp.linea1_id) === Number(hw.id) || Number(sp.linea2_id) === Number(hw.id);
    } catch (e) {
      return false;
    }
  }) : null;

  const objLinea1 = (hardwareLocales || []).find(h => Number(h.id) === Number(linea1Id));
  const objLinea2 = (hardwareLocales || []).find(h => Number(h.id) === Number(linea2Id));

  const usuariosAsignados = data.usuarios || (data.usuario ? [data.usuario] : []);
  
  const esDptoAsignado = String(usuarioId || '').startsWith('DPTO_');
  const dptoIdExtraido = esDptoAsignado ? String(usuarioId).replace('DPTO_', '') : null;

  const dptoSel = esDptoAsignado 
    ? (dptosLocales || []).find(d => String(d.id) === String(dptoIdExtraido))
    : null;

  const usuarioSel = !esDptoAsignado 
    ? (usuariosLocales || []).find(u => Number(u.id) === Number(usuarioId))
    : null;
    
  const puestoSel = (puestosLocales || []).find(p => Number(p.id) === Number(puestoId));

  const mostrarToast = (msj) => {
    setToastMessage(msj);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const construirEspecificacionesFinal = () => {
    if (esEquipoComputo) {
      return JSON.stringify({
        cpu: cpu.trim(),
        ram: ram.trim(),
        discos: disco ? disco.split(',').map(d => d.trim()) : [],
        gpu: ''
      });
    }
    if (esTelefono) {
      return JSON.stringify({
        imei1: imei1.trim(),
        imei2: imei2.trim(),
        linea1_id: linea1Id ? Number(linea1Id) : null,
        linea2_id: linea2Id ? Number(linea2Id) : null
      });
    }
    if (esLinea) {
      return JSON.stringify({
        numero_linea: serial.trim(),
        operador: marca.trim(),
        tipo_chip: modelo.trim(),
        iccid: iccid.trim()
      });
    }
    return hw.especificaciones || '';
  };

  const handleSave = async (e) => {
    e.preventDefault();

    let finalMac = hw.mac_address;
    if (esTelefono) {
      finalMac = imei2 ? `${imei1.trim()}, ${imei2.trim()}` : imei1.trim();
    }

    const especsJson = construirEspecificacionesFinal();
    
    const finalUsuarioId = (estado === 'Asignado' && !esDptoAsignado && usuarioId) ? Number(usuarioId) : null;
    const finalDepartamentoId = (estado === 'Asignado' && esDptoAsignado && dptoIdExtraido) ? Number(dptoIdExtraido) : null;
    const finalPuestoId = estado === 'Asignado' && !esTelefono && !esLinea && puestoId ? Number(puestoId) : null;
    const finalUbicacion = estado === 'En Stock' ? depositoStock : null;

    const token = localStorage.getItem('token') || localStorage.getItem('itam_token');
    const userSession = JSON.parse(localStorage.getItem('itam_user') || '{}');

    try {
      const res = await fetch(`/api/hardware/${hw.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
          'x-user-name': userSession.sam_account_name || userSession.username || currentUser.username || 'Admin',
          'x-user-rol': userSession.rol || currentUser.rol || 'ADMIN'
        },
        body: JSON.stringify({
          marca: marca.trim(),
          modelo: modelo.trim(),
          serial: serial.trim(),
          mac_address: finalMac,
          hostname: (esTelefono || esLinea) ? null : hostname.trim(),
          ip_address: (esTelefono || esLinea) ? null : ipAddress.trim(),
          especificaciones: especsJson,
          estado,
          ubicacion: finalUbicacion,
          ubicacion_deposito: finalUbicacion,
          usuario_id: finalUsuarioId,
          departamento_id: finalDepartamentoId,
          puesto_id: finalPuestoId,
          cpu: esEquipoComputo ? (cpu.trim() || null) : null,
          ram: esEquipoComputo ? (ram.trim() || null) : null,
          disco: esEquipoComputo ? (disco.trim() || null) : null
        })
      });

      if (res.ok) {
        setHw(prev => ({
          ...prev,
          marca: marca.trim(),
          modelo: modelo.trim(),
          serial: serial.trim(),
          mac_address: finalMac,
          hostname: (esTelefono || esLinea) ? null : hostname.trim(),
          ip_address: (esTelefono || esLinea) ? null : ipAddress.trim(),
          especificaciones: especsJson,
          estado,
          ubicacion: finalUbicacion,
          ubicacion_deposito: finalUbicacion,
          usuario_id: finalUsuarioId,
          departamento_id: finalDepartamentoId,
          puesto_id: finalPuestoId,
          cpu: cpu.trim() || null,
          ram: ram.trim() || null,
          disco: disco.trim() || null
        }));

        if (loadAllData) await loadAllData(true);

        setIsEditing(false);
        mostrarToast("¡Ficha técnica guardada con éxito!");

      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || "Error al actualizar la ficha del hardware");
      }
    } catch (err) {
      console.error("Error al guardar hardware:", err);
    }
  };

  const handleIrAlPuesto = () => {
    if (!data.puesto || !openPuesto360) return;
    onClose();
    openPuesto360({
      ...data.puesto,
      autoOpen: true
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-fade-in relative">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center text-lg">
              <i className={`fa-solid ${esTelefono ? 'fa-mobile-screen-button' : esLinea ? 'fa-sim-card' : 'fa-desktop'}`}></i>
            </div>
            
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-sky-400">{hw.codigo_activo}</span>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                  hw.estado === 'Asignado' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                  hw.estado === 'En Mantenimiento' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                  hw.estado === 'Baja' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                  'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  {hw.estado}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-100">{hw.marca} {hw.modelo}</h3>
            </div>

            {/* CÓDIGO QR EN LA CABECERA */}
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="Clic para ampliar, imprimir o descargar etiqueta QR"
              className="ml-2 p-1 bg-slate-900 border border-slate-800 hover:border-sky-500/50 rounded-xl transition-all group flex items-center justify-center cursor-pointer"
            >
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(hw.codigo_activo)}`}
                alt={`QR ${hw.codigo_activo}`}
                className="w-9 h-9 rounded-md bg-white p-0.5 group-hover:scale-105 transition-transform"
              />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBitacora(true)}
              className="px-3 py-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <i className="fa-solid fa-clock-rotate-left"></i>
              <span>Bitácora</span>
            </button>
            
            {puedeEditar(currentUser) && (
              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                  isEditing 
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' 
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <i className="fa-solid fa-pen-to-square"></i>
                <span>{isEditing ? 'Ver Ficha' : 'Editar'}</span>
              </button>
            )}

            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold ml-2 cursor-pointer">&times;</button>
          </div>
        </div>

        {/* TOAST BANNER */}
        {toastMessage && (
          <div className="absolute top-20 right-6 z-[500] bg-emerald-500 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-2xl border border-emerald-300 flex items-center gap-2 text-xs animate-bounce">
            <i className="fa-solid fa-circle-check text-sm"></i>
            <span>{toastMessage}</span>
          </div>
        )}

        {/* CONTENIDO */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">

          {isEditing ? (
            <form onSubmit={handleSave} className="p-4 bg-slate-950 rounded-xl border border-amber-500/30 space-y-3 text-xs">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2">Editar Ficha Técnica</h4>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">
                    {esLinea ? 'Proveedor / Operador:' : 'Marca:'}
                  </label>
                  <input
                    type="text"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">
                    {esLinea ? 'Tipo Chip:' : 'Modelo:'}
                  </label>
                  {esLinea ? (
                    <select
                      value={modelo}
                      onChange={(e) => setModelo(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-amber-400 font-semibold"
                    >
                      <option value="SIM">SIM Física</option>
                      <option value="eSIM">eSIM Virtual</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={modelo}
                      onChange={(e) => setModelo(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-amber-400"
                      required
                    />
                  )}
                </div>
              </div>

              {esTelefono && (
                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">Etiqueta Pegatina (Pegada en tlf):</label>
                    <input
                      type="text"
                      value={serial}
                      onChange={(e) => setSerial(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 font-mono text-amber-300 font-bold focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-sky-400 font-bold mb-1">IMEI 1 (Principal):</label>
                      <input
                        type="text"
                        value={imei1}
                        onChange={(e) => setImei1(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sky-300 font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-sky-400 font-bold mb-1">IMEI 2 (Secundario):</label>
                      <input
                        type="text"
                        value={imei2}
                        onChange={(e) => setImei2(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sky-300 font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block mb-2">
                      <i className="fa-solid fa-sim-card mr-1"></i> Asignación de Líneas / Chips
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[10px] text-slate-400 font-semibold">Línea SIM 1:</label>
                          {linea1Id && (
                            <button
                              type="button"
                              onClick={() => setLinea1Id('')}
                              className="text-[10px] text-rose-400 hover:text-rose-300 font-bold underline cursor-pointer"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowLineaPickerSlot('linea1')}
                          className="w-full bg-slate-950 border border-slate-800 hover:border-emerald-500/50 rounded-lg p-2 text-left flex items-center justify-between transition group cursor-pointer"
                        >
                          <div className="truncate">
                            {objLinea1 ? (
                              <div className="truncate">
                                <span className="text-xs font-bold text-emerald-400 block font-mono truncate">
                                  {objLinea1.serial}
                                </span>
                                <span className="text-[10px] text-slate-400 font-semibold block">
                                  ({objLinea1.modelo || 'SIM'} - {objLinea1.marca})
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 block">Sin Línea / Sin SIM</span>
                            )}
                          </div>
                          <i className="fa-solid fa-magnifying-glass text-slate-500 group-hover:text-emerald-400 text-xs ml-2"></i>
                        </button>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[10px] text-slate-400 font-semibold">Línea SIM 2 / eSIM:</label>
                          {linea2Id && (
                            <button
                              type="button"
                              onClick={() => setLinea2Id('')}
                              className="text-[10px] text-rose-400 hover:text-rose-300 font-bold underline cursor-pointer"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowLineaPickerSlot('linea2')}
                          className="w-full bg-slate-950 border border-slate-800 hover:border-emerald-500/50 rounded-lg p-2 text-left flex items-center justify-between transition group cursor-pointer"
                        >
                          <div className="truncate">
                            {objLinea2 ? (
                              <div className="truncate">
                                <span className="text-xs font-bold text-emerald-400 block font-mono truncate">
                                  {objLinea2.serial}
                                </span>
                                <span className="text-[10px] text-slate-400 font-semibold block">
                                  ({objLinea2.modelo || 'SIM'} - {objLinea2.marca})
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 block">Sin Línea Secundaria</span>
                            )}
                          </div>
                          <i className="fa-solid fa-magnifying-glass text-slate-500 group-hover:text-emerald-400 text-xs ml-2"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {esLinea && (
                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
                  <div>
                    <label className="block text-[11px] text-emerald-400 font-bold mb-1">Número Telefónico:</label>
                    <input
                      type="text"
                      value={serial}
                      onChange={(e) => setSerial(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 font-mono text-emerald-300 font-bold focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">Número de Serie del Chip (ICCID):</label>
                    <input
                      type="text"
                      value={iccid}
                      onChange={(e) => setIccid(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              )}

              {!esTelefono && !esLinea && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">Número Serial (S/N):</label>
                    <input
                      type="text"
                      value={serial}
                      onChange={(e) => setSerial(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">Hostname (Nombre Red):</label>
                    <input
                      type="text"
                      value={hostname}
                      onChange={(e) => setHostname(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              )}

              <div className={`grid ${estado === 'En Stock' ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                <div>
                  <label className="block text-[11px] text-slate-400 font-bold mb-1">Estado:</label>
                  <select
                    value={estado}
                    onChange={(e) => setEstado(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-semibold focus:outline-none focus:border-amber-400"
                  >
                    <option value="En Stock">En Stock</option>
                    <option value="Asignado">Asignado</option>
                    <option value="En Mantenimiento">En Mantenimiento</option>
                    <option value="Baja">Baja</option>
                  </select>
                </div>

                {estado === 'En Stock' && (
                  <div className="animate-fade-in">
                    <label className="block text-[11px] text-sky-400 font-bold mb-1">
                      <i className="fa-solid fa-warehouse mr-1"></i>Depósito / Ubicación:
                    </label>
                    <select
                      value={depositoStock}
                      onChange={(e) => setDepositoStock(e.target.value)}
                      className="w-full bg-slate-900 border border-sky-500/40 rounded-lg px-3 py-1.5 text-sky-300 font-semibold focus:outline-none focus:border-sky-400"
                    >
                      <option value="Depósito Principal (Piso 4)">📦 Depósito Principal (Piso 4)</option>
                      <option value="Tecnología (Piso 3)">🔧 Tecnología (Piso 3)</option>
                    </select>
                  </div>
                )}
              </div>

              {esEquipoComputo && (
                <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                  <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-microchip"></i>
                    <span>Especificaciones Técnicas (CPU / RAM / Disco)</span>
                  </span>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 font-bold mb-1">CPU:</label>
                      <input
                        type="text"
                        value={cpu}
                        onChange={(e) => setCpu(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-100 font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-bold mb-1">RAM:</label>
                      <input
                        type="text"
                        value={ram}
                        onChange={(e) => setRam(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-100 font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-bold mb-1">Disco:</label>
                      <input
                        type="text"
                        value={disco}
                        onChange={(e) => setDisco(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-100 font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>
              )}

              {estado === 'Asignado' && (
                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2 animate-fade-in">
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                    <i className="fa-solid fa-user-check mr-1"></i> Asignación de Responsable
                  </span>

                  <div className={`grid ${esTelefono || esLinea ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowUserPicker(true)}
                        className="w-full bg-slate-950 border border-slate-800 hover:border-emerald-500/50 rounded-lg p-2 text-left flex items-center justify-between transition group cursor-pointer"
                      >
                        <div className="truncate">
                          {dptoSel ? (
                            <div>
                              <span className="text-xs font-bold text-sky-400 block truncate flex items-center gap-1.5">
                                <i className="fa-solid fa-building text-[10px]"></i>
                                {dptoSel.nombre || dptoSel.departamento_nombre}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono block">Uso Común Departamental</span>
                            </div>
                          ) : usuarioSel ? (
                            <div>
                              <span className="text-xs font-semibold text-slate-200 block truncate">
                                {usuarioSel.nombre_completo || usuarioSel.nombre}
                              </span>
                              <span className="text-[10px] text-sky-400 font-mono block">{usuarioSel.sam_account_name}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 block">Sin Asignar (Almacén)</span>
                          )}
                        </div>
                        <i className="fa-solid fa-magnifying-glass text-slate-500 group-hover:text-emerald-400 text-xs ml-2"></i>
                      </button>
                    </div>

                    {!esTelefono && !esLinea && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowPuestoPicker(true)}
                          className="w-full bg-slate-950 border border-slate-800 hover:border-sky-500/50 rounded-lg p-2 text-left flex items-center justify-between transition group cursor-pointer"
                        >
                          <div className="truncate">
                            <span className="text-xs font-bold text-sky-400 block truncate">
                              {puestoSel ? puestoSel.codigo_puesto : 'Sin Puesto / Stock'}
                            </span>
                          </div>
                          <i className="fa-solid fa-map-location-dot text-slate-500 group-hover:text-sky-400 text-xs ml-2"></i>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold hover:bg-amber-400 transition shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          ) : (
            /* VISTA LECTURA */
            <div className="grid grid-cols-2 gap-3">
              {esTelefono ? (
                <>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                      Identificadores del Teléfono
                    </span>
                    <div className="space-y-1 font-mono text-xs">
                      <div>
                        <span className="text-slate-500 font-bold">Etiqueta:</span>{" "}
                        <span className="text-amber-300 font-bold">{hw.serial || 'Sin Etiqueta'}</span>
                      </div>
                      <div className="text-sky-400">
                        <span className="text-slate-500 font-bold">IMEI 1:</span> {imei1 || 'N/A'}
                      </div>
                      {imei2 && (
                        <div className="text-sky-400">
                          <span className="text-slate-500 font-bold">IMEI 2:</span> {imei2}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block flex items-center gap-1">
                      <i className="fa-solid fa-sim-card"></i> Líneas / Chips Insertados
                    </span>
                    <div className="space-y-1.5 font-mono text-xs">
                      {objLinea1 ? (
                        <div 
                          onClick={() => {
                            if (typeof openHardware360 === 'function') openHardware360(objLinea1.id);
                            else if (typeof window.openHardware360 === 'function') window.openHardware360(objLinea1.id);
                          }}
                          className="bg-emerald-500/10 border border-emerald-500/20 hover:border-emerald-500/50 hover:bg-emerald-500/20 p-2 rounded-lg cursor-pointer transition group flex items-center justify-between select-none"
                        >
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">SIM 1 Principal</span>
                            <span className="text-emerald-400 font-bold block group-hover:underline">{objLinea1.serial}</span>
                            <span className="text-[10px] text-slate-400 block font-sans">({objLinea1.modelo || 'SIM'} - {objLinea1.marca})</span>
                          </div>
                          <i className="fa-solid fa-arrow-up-right-from-square text-emerald-400/60 group-hover:text-emerald-400 text-xs transition"></i>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic block text-[11px]">SIM 1: Sin Línea</span>
                      )}

                      {objLinea2 ? (
                        <div 
                          onClick={() => {
                            if (typeof openHardware360 === 'function') openHardware360(objLinea2.id);
                            else if (typeof window.openHardware360 === 'function') window.openHardware360(objLinea2.id);
                          }}
                          className="bg-emerald-500/10 border border-emerald-500/20 hover:border-emerald-500/50 hover:bg-emerald-500/20 p-2 rounded-lg cursor-pointer transition group flex items-center justify-between select-none"
                        >
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">SIM 2 Secundaria</span>
                            <span className="text-emerald-400 font-bold block group-hover:underline">{objLinea2.serial}</span>
                            <span className="text-[10px] text-slate-400 block font-sans">({objLinea2.modelo || 'SIM'} - {objLinea2.marca})</span>
                          </div>
                          <i className="fa-solid fa-arrow-up-right-from-square text-emerald-400/60 group-hover:text-emerald-400 text-xs transition"></i>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : esLinea ? (
                <>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Datos de la Línea</span>
                    <div className="font-mono text-xs space-y-1">
                      <div className="text-emerald-400 font-bold text-sm">{hw.serial || 'N/A'}</div>
                      <div className="text-slate-300">Operador: <strong>{hw.marca}</strong></div>
                      <div className="text-slate-400">Tipo: <strong>{hw.modelo}</strong></div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Serie del Chip (ICCID)</span>
                    <span className="font-mono text-slate-200 text-xs font-bold block">{iccid || 'N/A'}</span>
                  </div>

                  <div className="col-span-2 p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <span className="text-[10px] text-sky-400 font-bold uppercase tracking-wider block flex items-center gap-1.5">
                      <i className="fa-solid fa-mobile-screen-button"></i> Teléfono o Dispositivo Vinculado
                    </span>

                    {telefonoVinculado ? (
                      <div
                        onClick={() => {
                          if (typeof openHardware360 === 'function') openHardware360(telefonoVinculado.id);
                          else if (typeof window.openHardware360 === 'function') window.openHardware360(telefonoVinculado.id);
                        }}
                        className="p-3 bg-sky-500/10 border border-sky-500/20 hover:border-sky-500/50 hover:bg-sky-500/20 rounded-xl cursor-pointer transition group flex items-center justify-between select-none"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center text-sm font-bold">
                            <i className="fa-solid fa-mobile-screen"></i>
                          </div>
                          <div>
                            <span className="font-bold text-slate-100 text-xs block group-hover:text-sky-300 transition">
                              {telefonoVinculado.marca} {telefonoVinculado.modelo}
                            </span>
                            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 mt-0.5">
                              <span className="text-sky-400 font-bold">{telefonoVinculado.codigo_activo}</span>
                              <span>•</span>
                              <span>Etiqueta: <strong className="text-amber-300">{telefonoVinculado.serial || 'Sin Tag'}</strong></span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-sky-400 uppercase bg-sky-500/20 px-2 py-0.5 rounded border border-sky-500/30">
                            Ver Teléfono
                          </span>
                          <i className="fa-solid fa-arrow-up-right-from-square text-sky-400 text-xs"></i>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl text-slate-500 text-xs italic">
                        🚫 Esta línea no se encuentra insertada en ningún teléfono en este momento.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1">Número de Serial</span>
                    <span className="font-mono text-slate-200 text-xs font-bold">{hw.serial || 'N/A'}</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1">Hostname / IP</span>
                    <span className="font-mono text-sky-400 text-xs font-bold block">{hw.hostname || 'N/A'}</span>
                    <span className="text-[11px] text-slate-400 font-mono mt-0.5 block">IP: {hw.ip_address || 'DHCP'}</span>
                  </div>
                </>
              )}

              {esEquipoComputo && (
                <div className="col-span-2 p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                  <span className="text-[10px] text-sky-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-microchip"></i>
                    <span>Especificaciones Técnicas</span>
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 bg-slate-900 rounded-lg border border-slate-800/80">
                      <span className="text-[9px] text-slate-500 font-bold uppercase block">Procesador</span>
                      <span className="text-xs font-mono font-bold text-slate-200 block truncate">{hw.cpu || 'N/A'}</span>
                    </div>
                    <div className="p-2 bg-slate-900 rounded-lg border border-slate-800/80">
                      <span className="text-[9px] text-slate-500 font-bold uppercase block">Memoria RAM</span>
                      <span className="text-xs font-mono font-bold text-sky-400 block truncate">{hw.ram || 'N/A'}</span>
                    </div>
                    <div className="p-2 bg-slate-900 rounded-lg border border-slate-800/80">
                      <span className="text-[9px] text-slate-500 font-bold uppercase block">Disco Duro</span>
                      <span className="text-xs font-mono font-bold text-emerald-400 block truncate">{hw.disco || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              )}

              {hw.estado === 'Asignado' && (
                <>
                  <div className={`${esTelefono || esLinea ? 'col-span-2' : ''} p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5`}>
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block mb-1">
                      <i className="fa-solid fa-user-check mr-1"></i>Responsable / Asignación
                    </span>

                    {dptoSel ? (
                      <div className="p-2 bg-sky-500/10 border border-sky-500/30 rounded-lg flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-sky-300 block flex items-center gap-1.5">
                            <i className="fa-solid fa-building text-[10px]"></i>
                            {dptoSel.nombre || dptoSel.departamento_nombre}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Uso Común Departamental</span>
                        </div>
                        <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                          {dptoSel.prefijo || 'DPT'}
                        </span>
                      </div>
                    ) : usuariosAsignados.length > 0 ? (
                      usuariosAsignados.map((u, i) => (
                        <div 
                          key={i} 
                          onClick={() => openUser360 && openUser360(u.id)}
                          className="flex items-center gap-2 p-1.5 bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-lg cursor-pointer transition group"
                        >
                          <i className="fa-solid fa-user text-xs text-emerald-400"></i>
                          <span className="text-xs font-semibold text-slate-200 group-hover:text-emerald-300">
                            {u.nombre_completo || u.nombre}
                          </span>
                        </div>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500 italic block">Sin asignación asignada</span>
                    )}
                  </div>

                  {!esTelefono && !esLinea && (
                    <div 
                      onClick={handleIrAlPuesto}
                      className={`p-4 bg-slate-950 rounded-xl border border-slate-800 ${data.puesto ? 'hover:border-sky-500/50 cursor-pointer group' : ''}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] text-sky-400 font-bold uppercase tracking-wider block">
                          <i className="fa-solid fa-location-dot mr-1"></i>Ubicación Fija / Puesto
                        </span>
                        {data.puesto && <i className="fa-solid fa-map-location-dot text-xs text-slate-500 group-hover:text-sky-400 transition"></i>}
                      </div>

                      <span className="font-bold text-sky-400 text-xs group-hover:underline block">
                        {data.puesto ? data.puesto.codigo_puesto : 'Sin Puesto'}
                      </span>
                      {data.puesto && (
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          Punto Red: {data.puesto.punto_red || 'N/A'} • Haz clic para ver en mapa
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}

              {hw.estado === 'En Mantenimiento' && (
                <div className="col-span-2 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-sm font-bold">
                      <i className="fa-solid fa-screwdriver-wrench"></i>
                    </div>
                    <div>
                      <span className="text-[10px] text-amber-400/80 font-bold uppercase tracking-wider block">Estado de Mantenimiento</span>
                      <span className="text-xs font-bold text-slate-100">
                        {mantenimientoTipo === 'Proveedor Externo' ? '🚚 Custodia: Proveedor Externo' : '🎧 Custodia: Equipo de Tecnología'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {hw.estado === 'En Stock' && (
                <div className="col-span-2 p-3.5 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-medium">📦 Disponible en Almacén / Stock</span>
                  <span className="text-xs font-bold text-sky-400 font-mono bg-sky-500/10 px-2.5 py-1 rounded-lg border border-sky-500/20">
                    {hw.ubicacion || hw.ubicacion_deposito || 'Depósito Principal (Piso 4)'}
                  </span>
                </div>
              )}

              {hw.estado === 'Baja' && (
                <div className="col-span-2 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-center">
                  <span className="text-xs text-rose-400 font-medium">🚫 Este equipo ha sido desincorporado del inventario (Baja).</span>
                </div>
              )}
            </div>
          )}

        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition cursor-pointer">
            Cerrar
          </button>
        </div>

      </div>

      {showBitacora && window.ModalBitacoraActivo && (
        <window.ModalBitacoraActivo
          hardwareId={hw.id}
          codigoActivo={hw.codigo_activo}
          onClose={() => setShowBitacora(false)}
        />
      )}

      {/* MODAL AMPLIADO PARA DESCARGAR / IMPRIMIR ETIQUETA QR COMPACTA */}
      {showQrModal && (
        <div className="fixed inset-0 z-[500] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xs w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-qrcode text-sky-400"></i> Etiqueta de Activo
              </h4>
              <button onClick={() => setShowQrModal(false)} className="text-slate-400 hover:text-slate-100 cursor-pointer">
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* PLANTILLA DE ETIQUETA MINIMALISTA */}
            <div id="print-qr-area" className="p-4 bg-white rounded-2xl text-slate-950 space-y-2 border border-slate-200 shadow-inner">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                PROPERTY OF ITAM ENTERPRISE
              </p>
              
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(hw.codigo_activo)}`}
                alt="QR Code"
                className="w-40 h-40 mx-auto"
              />

              <p className="text-sm font-mono font-black tracking-wider text-slate-900">
                {hw.codigo_activo}
              </p>
            </div>

            {/* BOTONES ACCIÓN */}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <a
                href={`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(hw.codigo_activo)}`}
                target="_blank"
                rel="noreferrer"
                download={`QR_${hw.codigo_activo}.png`}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
              >
                <i className="fa-solid fa-download"></i> Descargar
              </a>

              <button
                type="button"
                onClick={() => {
                  const printContent = document.getElementById('print-qr-area').outerHTML;
                  const win = window.open('', '', 'width=350,height=450');
                  win.document.write(`
                    <html>
                      <head>
                        <title>Etiqueta - ${hw.codigo_activo}</title>
                        <script src="https://cdn.tailwindcss.com"></script>
                      </head>
                      <body class="flex items-center justify-center min-h-screen bg-white p-4" onload="window.print(); window.close();">
                        ${printContent}
                      </body>
                    </html>
                  `);
                  win.document.close();
                }}
                className="py-2.5 px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <i className="fa-solid fa-print"></i> Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUSCADOR DE USUARIOS Y DEPARTAMENTOS */}
      {showUserPicker && (
        <ModalBuscarUsuarioHardware
          usuariosList={usuariosLocales}
          departamentosList={dptosLocales}
          usuarioActualId={usuarioId}
          onSelect={(uId) => {
            setUsuarioId(uId);
            setShowUserPicker(false);
          }}
          onClose={() => setShowUserPicker(false)}
        />
      )}

      {/* BUSCADOR DE PUESTOS EN CROQUIS */}
      {showPuestoPicker && (
        <ModalBuscarPuestoHardware
          puestosList={puestosLocales}
          departamentosList={departamentosList}
          svgContent={svgContent}
          puestoActualId={puestoId}
          onSelect={(pId) => {
            setPuestoId(pId);
            setShowPuestoPicker(false);
          }}
          onClose={() => setShowPuestoPicker(false)}
        />
      )}

      {/* MINI MODAL BUSCADOR DE LÍNEAS / CHIPS */}
      {showLineaPickerSlot && (
        <ModalBuscarLineaHardware
          hardwareList={hardwareLocales}
          lineaActualId={showLineaPickerSlot === 'linea1' ? linea1Id : linea2Id}
          lineaOtraId={showLineaPickerSlot === 'linea1' ? linea2Id : linea1Id}
          titulo={showLineaPickerSlot === 'linea1' ? 'Seleccionar Línea SIM 1' : 'Seleccionar Línea SIM 2 / eSIM'}
          onSelect={(lId) => {
            if (showLineaPickerSlot === 'linea1') setLinea1Id(lId);
            else setLinea2Id(lId);
            setShowLineaPickerSlot(null);
          }}
          onClose={() => setShowLineaPickerSlot(null)}
        />
      )}

    </div>
  );
}

// COMPONENTE BUSCADOR AUTÓNOMO DE LÍNEAS
function ModalBuscarLineaHardware({ hardwareList = [], lineaActualId, lineaOtraId, titulo, onSelect, onClose }) {
  const [query, setQuery] = useState('');

  const idsLineasOcupadasEnOtrosTlfs = useMemo(() => {
    const ocupadas = new Set();

    (hardwareList || []).forEach(h => {
      if (!h || h.tipo !== 'Teléfono' || !h.especificaciones) return;

      try {
        const sp = typeof h.especificaciones === 'string' ? JSON.parse(h.especificaciones) : h.especificaciones;

        if (sp.linea1_id && String(sp.linea1_id) !== String(lineaActualId)) {
          ocupadas.add(Number(sp.linea1_id));
        }
        if (sp.linea2_id && String(sp.linea2_id) !== String(lineaActualId)) {
          ocupadas.add(Number(sp.linea2_id));
        }
      } catch (e) {}
    });

    return ocupadas;
  }, [hardwareList, lineaActualId]);

  const lineasFiltradas = (hardwareList || []).filter(h => {
    if (!h || !h.tipo) return false;
    const tipoNorm = h.tipo.trim().toLowerCase();
    const esTipoLinea = tipoNorm.includes('línea') || tipoNorm.includes('linea') || tipoNorm.includes('sim');
    if (!esTipoLinea) return false;

    if (lineaOtraId && String(h.id) === String(lineaOtraId)) return false;
    if (idsLineasOcupadasEnOtrosTlfs.has(Number(h.id))) return false;

    const disponibleOActual = h.estado === 'En Stock' || String(h.id) === String(lineaActualId);
    if (!disponibleOActual) return false;

    const q = query.toLowerCase().trim();
    if (!q) return true;

    const num = (h.serial || '').toLowerCase();
    const oper = (h.marca || '').toLowerCase();
    const tipo = (h.modelo || '').toLowerCase();
    const cod = (h.codigo_activo || '').toLowerCase();

    return num.includes(q) || oper.includes(q) || tipo.includes(q) || cod.includes(q);
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-sm">
              <i className="fa-solid fa-sim-card"></i>
            </div>
            <h4 className="text-sm font-bold text-slate-100">{titulo}</h4>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>

        <div className="p-3 bg-slate-950 border-b border-slate-800">
          <input
            type="text"
            placeholder="Buscar por número, operador o tipo (Ej: Movistar, eSIM)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            autoFocus
          />
        </div>

        <div className="p-2 space-y-1 overflow-y-auto flex-1">
          <button
            type="button"
            onClick={() => onSelect('')}
            className="w-full p-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-left text-xs text-slate-400 font-semibold cursor-pointer"
          >
            🚫 Sin Línea / Ranura Vacía
          </button>

          {lineasFiltradas.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs">
              No hay líneas telefónicas disponibles (sin asignar) en este momento.
            </div>
          ) : (
            lineasFiltradas.map(l => {
              const esSeleccionada = String(l.id) === String(lineaActualId);
              const chipTipo = l.modelo || 'SIM';

              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelect(l.id)}
                  className={`w-full p-2.5 rounded-xl border transition text-left flex items-center justify-between cursor-pointer ${
                    esSeleccionada 
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' 
                      : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-mono font-bold text-xs flex items-center gap-2">
                      <span>{l.serial}</span>
                      <span className="text-[10px] font-sans font-semibold px-2 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                        ({chipTipo} - {l.marca})
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">{l.codigo_activo}</div>
                  </div>
                  {esSeleccionada && <i className="fa-solid fa-check text-emerald-400 text-xs"></i>}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function ModalBuscarUsuarioHardware({ usuariosList = [], departamentosList = [], usuarioActualId, onSelect, onClose }) {
  const [modo, setModo] = useState('USUARIO');
  const [query, setQuery] = useState('');

  const filtrados = (usuariosList || []).filter(u => {
    if (!u) return false;
    const q = query.toLowerCase().trim();
    const nombre = (u.nombre_completo || u.nombre || '').toLowerCase();
    const sam = (u.sam_account_name || '').toLowerCase();
    return !q || nombre.includes(q) || sam.includes(q);
  });

  const dptosFiltrados = (departamentosList || []).filter(d => {
    if (!d) return false;
    const q = query.toLowerCase().trim();
    const nombre = (d.nombre || d.departamento_nombre || '').toLowerCase();
    const prefijo = (d.prefijo || '').toLowerCase();
    return !q || nombre.includes(q) || prefijo.includes(q);
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <i className="fa-solid fa-user-check text-emerald-400"></i>
              <span>Asignar Responsable del Activo</span>
            </h4>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => { setModo('USUARIO'); setQuery(''); }}
              className={`py-1.5 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                modo === 'USUARIO'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-user"></i>
              <span>Colaborador</span>
            </button>

            <button
              type="button"
              onClick={() => { setModo('DEPARTAMENTO'); setQuery(''); }}
              className={`py-1.5 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                modo === 'DEPARTAMENTO'
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-building"></i>
              <span>Departamento</span>
            </button>
          </div>
        </div>

        <div className="p-3 bg-slate-950 border-b border-slate-800">
          <input
            type="text"
            placeholder={modo === 'USUARIO' ? "Buscar por nombre de colaborador..." : "Buscar área o departamento..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            autoFocus
          />
        </div>

        <div className="p-2 space-y-1 overflow-y-auto flex-1">
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="w-full p-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-left text-xs text-slate-400 font-semibold cursor-pointer mb-1"
          >
            🚫 Sin Asignar (Almacén / Stock)
          </button>

          {modo === 'USUARIO' ? (
            filtrados.length > 0 ? (
              filtrados.map(u => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelect(u.id)}
                  className={`w-full p-2.5 rounded-xl border transition text-left flex items-center justify-between cursor-pointer ${
                    String(u.id) === String(usuarioActualId) 
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' 
                      : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-bold text-xs">{u.nombre_completo || u.nombre}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{u.sam_account_name || 'N/A'}</div>
                  </div>
                  {String(u.id) === String(usuarioActualId) && <i className="fa-solid fa-check text-emerald-400 text-xs"></i>}
                </button>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic py-6 text-center">No se encontraron colaboradores.</p>
            )
          ) : (
            dptosFiltrados.length > 0 ? (
              dptosFiltrados.map(d => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelect(`DPTO_${d.id}`)}
                  className={`w-full p-2.5 rounded-xl border transition text-left flex items-center justify-between cursor-pointer ${
                    String(`DPTO_${d.id}`) === String(usuarioActualId) 
                      ? 'bg-sky-500/10 border-sky-500/40 text-sky-300' 
                      : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-400 font-mono font-bold text-xs flex items-center justify-center border border-sky-500/30">
                      {d.prefijo || 'DPT'}
                    </div>
                    <div>
                      <div className="font-bold text-xs">{d.nombre || d.departamento_nombre}</div>
                      <div className="text-[10px] text-slate-400 font-mono">Uso Común Departamental</div>
                    </div>
                  </div>
                  {String(`DPTO_${d.id}`) === String(usuarioActualId) && <i className="fa-solid fa-check text-sky-400 text-xs"></i>}
                </button>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic py-6 text-center">No se encontraron departamentos.</p>
            )
          )}
        </div>

      </div>
    </div>
  );
}

function ModalBuscarPuestoHardware({ puestosList = [], puestoActualId, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [deptoFiltro, setDeptoFiltro] = useState('TODOS');

  const deptosDisponibles = Array.from(
    new Set((puestosList || []).map(p => p.piso_area || 'Sin Área/Depto'))
  ).sort();

  const filtrados = (puestosList || []).filter(p => {
    if (!p) return false;
    if (deptoFiltro !== 'TODOS') {
      const areaActual = p.piso_area || 'Sin Área/Depto';
      if (areaActual !== deptoFiltro) return false;
    }
    const q = query.toLowerCase().trim();
    if (!q) return true;

    const cod = (p.codigo_puesto || '').toLowerCase();
    const ptr = (p.punto_red || '').toLowerCase();
    const usr = (p.usuario_nombre || '').toLowerCase();

    return cod.includes(q) || ptr.includes(q) || usr.includes(q);
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[400] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center text-sm font-bold">
              <i className="fa-solid fa-list-check"></i>
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-100">Seleccionar Puesto / Ubicación</h4>
              <p className="text-[10px] text-slate-400">Selecciona la estación de trabajo para asignar el equipo</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold cursor-pointer">&times;</button>
        </div>

        <div className="p-4 bg-slate-950/60 border-b border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-xs text-slate-500"></i>
              <input
                type="text"
                placeholder="Buscar por código, punto de red o usuario..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                autoFocus
              />
            </div>

            <button
              type="button"
              onClick={() => onSelect(null)}
              className="px-3 py-2 bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <i className="fa-solid fa-ban"></i>
              <span>Sin Puesto (Almacén)</span>
            </button>
          </div>

          {deptosDisponibles.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-semibold scrollbar-thin">
              <button
                type="button"
                onClick={() => setDeptoFiltro('TODOS')}
                className={`px-2.5 py-1 rounded-lg border transition whitespace-nowrap cursor-pointer ${
                  deptoFiltro === 'TODOS'
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Todas las Áreas ({puestosList.length})
              </button>
              {deptosDisponibles.map(depto => (
                <button
                  key={depto}
                  type="button"
                  onClick={() => setDeptoFiltro(depto)}
                  className={`px-2.5 py-1 rounded-lg border transition whitespace-nowrap cursor-pointer ${
                    deptoFiltro === depto
                      ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {depto}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 overflow-y-auto space-y-2 flex-1 bg-slate-950/30">
          {filtrados.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs font-medium space-y-2">
              <i className="fa-solid fa-folder-open text-3xl text-slate-700 block"></i>
              <p>No se encontraron puestos que coincidan con la búsqueda.</p>
            </div>
          ) : (
            filtrados.map(p => {
              const esSeleccionado = String(p.id) === String(puestoActualId);
              
              return (
                <div
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className={`p-3 rounded-xl border transition-all duration-150 flex items-center justify-between cursor-pointer group ${
                    esSeleccionado
                      ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 shadow-md shadow-emerald-500/5'
                      : 'bg-slate-900/80 border-slate-800/90 hover:bg-slate-800/80 hover:border-sky-500/40 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono border ${
                      esSeleccionado 
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' 
                        : 'bg-sky-500/10 border-sky-500/20 text-sky-400 group-hover:bg-sky-500/20'
                    }`}>
                      <i className="fa-solid fa-desktop"></i>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs font-mono text-sky-400 group-hover:underline">
                          {p.codigo_puesto}
                        </span>
                        {p.piso_area && (
                          <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                            {p.piso_area}
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-3">
                        <span>Punto Red: <strong className="text-slate-300">{p.punto_red || 'N/A'}</strong></span>
                        {p.usuario_nombre && (
                          <span className="text-emerald-400/90 font-sans font-medium">
                            <i className="fa-solid fa-user mr-1 text-[9px]"></i>{p.usuario_nombre}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {esSeleccionado ? (
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                        <i className="fa-solid fa-circle-check"></i> Asignado
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 group-hover:text-sky-400 transition">
                        Seleccionar <i className="fa-solid fa-chevron-right text-[10px] ml-1"></i>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-between items-center text-[11px] text-slate-400">
          <span>Mostrando <strong>{filtrados.length}</strong> de <strong>{puestosList.length}</strong> puestos</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold transition cursor-pointer"
          >
            Cancelar
          </button>
        </div>

      </div>
    </div>
  );
}

window.ModalHardware360 = ModalHardware360;
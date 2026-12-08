// public/js/components/ModalNuevoActivo.js

const { useState, useEffect, useRef } = window.React;

window.ModalNuevoActivo = function ModalNuevoActivo({ 
  setIsAddModalOpen, 
  hardwareList = [], 
  usuariosList = [], 
  croquisPuestos = [], 
  departamentosList = [], 
  svgContent = '',
  empresaConfig = { usar_almacen: false, ubicacion_stock_default: 'Almacén Principal' },
  loadAllData 
}) {
  const usaAlmacen = Boolean(empresaConfig?.usar_almacen);
  const ubicacionDefault = empresaConfig?.ubicacion_stock_default || 'Almacén Principal';

  const listaTiposConfig = window.CONFIG_TIPOS_ACTIVOS || [];
  const tipoInicial = listaTiposConfig.length > 0 ? listaTiposConfig[0].nombre : 'Laptop';

  const [mode, setMode] = useState('individual');
  const [tipo, setTipo] = useState(tipoInicial);
  const [codigoActivo, setCodigoActivo] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [serial, setSerial] = useState('');
  const [hostname, setHostname] = useState('');
  // Si la empresa NO usa almacén/depósito, arranca directamente en 'Asignado'
  const [estado, setEstado] = useState(usaAlmacen ? 'En Stock' : 'Asignado');
  const [depositoStock, setDepositoStock] = useState(ubicacionDefault);
  const [observaciones, setObservaciones] = useState('');

  // Campos específicos para Teléfonos
  const [imei1, setImei1] = useState('');
  const [imei2, setImei2] = useState('');
  const [linea1Id, setLinea1Id] = useState('');
  const [linea2Id, setLinea2Id] = useState('');

  // Campos específicos para Líneas
  const [iccid, setIccid] = useState('');

  // Modal para pegar desde Excel
  const [showPasteModal, setShowPasteModal] = useState(false);

  // Filtrar líneas corporativas disponibles dentro de hardwareList
  const lineasDisponibles = hardwareList.filter(
    h => h.tipo === 'Líneas' && (h.estado === 'En Stock' || h.id === Number(linea1Id) || h.id === Number(linea2Id))
  );

  // Pickers (Búsqueda de Usuario y Puesto Croquis)
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [showPuestoPicker, setShowPuestoPicker] = useState(false);
  const [usuarioId, setUsuarioId] = useState('');
  const [puestoId, setPuestoId] = useState('');

  const usuarioSel = usuariosList.find(u => String(u.id) === String(usuarioId));
  const puestoSel = croquisPuestos.find(p => String(p.id) === String(puestoId));

  // Estado del Toast Informativo / Error
  const [toastInfo, setToastInfo] = useState(null); 
  const [serialesConError, setSerialesConError] = useState([]);
  const [serialIndividualError, setSerialIndividualError] = useState(false);

  // Specs Cómputo
  const [cpu, setCpu] = useState('');
  const [ram, setRam] = useState('');
  const [gpu, setGpu] = useState('');
  const [discos, setDiscos] = useState(['']);

  // Lote state adaptativo
  const [loteItems, setLoteItems] = useState([{}, {}]);

  // Flags por tipo de activo
  const tipoInfo = window.getTipoActivoInfo ? window.getTipoActivoInfo(tipo) : null;
  const esEquipoComputo = tipoInfo ? tipoInfo.esComputo : (tipo === 'Laptop' || tipo === 'Desktop');
  const esTelefono = tipo === 'Teléfono';
  const esLinea = tipo === 'Líneas';

  const mostrarToast = (message, type = 'error', title = null) => {
    const tituloFinal = title || (type === 'error' ? 'Error de Validación' : 'Operación Exitosa');
    setToastInfo({ message, type, title: tituloFinal });
    setTimeout(() => setToastInfo(null), 4500);
  };

  // GENERACIÓN DINÁMICA DE CÓDIGO INMUTABLE
  useEffect(() => {
    const info = window.getTipoActivoInfo ? window.getTipoActivoInfo(tipo) : null;
    const prefijoCod = info ? info.prefijo : 'EQ';

    const count = hardwareList.filter(h => h.tipo === tipo).length + 1;
    const num = String(count).padStart(4, '0');
    setCodigoActivo(`INV-${prefijoCod}-${num}`);
  }, [tipo, hardwareList]);

  // Manejadores del lote
  const updateLoteField = (idx, field, val) => {
    const updated = [...loteItems];
    updated[idx] = { ...updated[idx], [field]: val };
    setLoteItems(updated);
    if (serialesConError.includes(idx)) {
      setSerialesConError(serialesConError.filter(i => i !== idx));
    }
  };

  const handleSetCantidadTotal = (nuevaCantidad) => {
    const num = Math.max(1, Math.min(200, parseInt(nuevaCantidad) || 1));
    setLoteItems(prev => {
      if (num > prev.length) {
        const adicionales = Array(num - prev.length).fill(null).map(() => ({}));
        return [...prev, ...adicionales];
      }
      return prev.slice(0, num);
    });
    setSerialesConError([]);
  };

  const handleAgregarFilas = (cant) => handleSetCantidadTotal(loteItems.length + cant);

  const removeLoteRow = (idx) => {
    if (loteItems.length === 1) return;
    setLoteItems(loteItems.filter((_, i) => i !== idx));
    setSerialesConError([]);
  };

  // VALIDACIÓN DE DUPLICADOS CONTRA EL INVENTARIO DE LA BASE DE DATOS Y DENTRO DEL LOTE
  const validarDuplicados = (itemsEvaluar) => {
    const indicesErrores = new Set();
    let mensajeError = null;

    const bdSeriales = new Set(
      hardwareList.map(h => (h.serial || '').trim().toLowerCase()).filter(s => s)
    );
    
    const bdImeis = new Set();
    const bdNumerosLineas = new Set();

    hardwareList.forEach(h => {
      if (h.especificaciones) {
        try {
          const sp = JSON.parse(h.especificaciones);
          if (sp.imei1) bdImeis.add(sp.imei1.trim().toLowerCase());
          if (sp.imei2) bdImeis.add(sp.imei2.trim().toLowerCase());
          if (sp.numero_linea) bdNumerosLineas.add(sp.numero_linea.trim().toLowerCase());
        } catch(e) {}
      }
    });

    const vistosEnLote = new Set();

    itemsEvaluar.forEach((item, idx) => {
      if (esTelefono) {
        const im1 = (item.imei1 || '').trim().toLowerCase();
        const im2 = (item.imei2 || '').trim().toLowerCase();

        if (im1) {
          if (bdImeis.has(im1)) {
            indicesErrores.add(idx);
            mensajeError = `El IMEI 1 "${item.imei1}" ya está registrado en el inventario.`;
          }
          if (vistosEnLote.has(im1)) {
            indicesErrores.add(idx);
            mensajeError = `El IMEI 1 "${item.imei1}" está repetido en este lote.`;
          }
          vistosEnLote.add(im1);
        }

        if (im2) {
          if (bdImeis.has(im2)) {
            indicesErrores.add(idx);
            mensajeError = `El IMEI 2 "${item.imei2}" ya está registrado en el inventario.`;
          }
          if (vistosEnLote.has(im2)) {
            indicesErrores.add(idx);
            mensajeError = `El IMEI 2 "${item.imei2}" está repetido en este lote.`;
          }
          vistosEnLote.add(im2);
        }

      } else if (esLinea) {
        const numLin = (item.numero || item.serial || '').trim().toLowerCase();
        if (numLin) {
          if (bdNumerosLineas.has(numLin) || bdSeriales.has(numLin)) {
            indicesErrores.add(idx);
            mensajeError = `La línea / número "${item.numero || item.serial}" ya existe en el inventario.`;
          }
          if (vistosEnLote.has(numLin)) {
            indicesErrores.add(idx);
            mensajeError = `La línea / número "${item.numero || item.serial}" está duplicada en este lote.`;
          }
          vistosEnLote.add(numLin);
        }

      } else {
        const sNum = (item.serial || '').trim().toLowerCase();
        if (sNum) {
          if (bdSeriales.has(sNum)) {
            indicesErrores.add(idx);
            mensajeError = `El Serial "${item.serial}" ya existe en el inventario.`;
          }
          if (vistosEnLote.has(sNum)) {
            indicesErrores.add(idx);
            mensajeError = `El Serial "${item.serial}" está duplicado dentro del mismo lote.`;
          }
          vistosEnLote.add(sNum);
        }
      }
    });

    return { indicesErrores: Array.from(indicesErrores), mensajeError };
  };

  // PROCESADOR DEL TEXTO COPIADO DESDE EXCEL
  const handleProcesarTextoExcel = (rawText) => {
    if (!rawText || !rawText.trim()) {
      mostrarToast("El contenido pegado está vacío.", "error");
      return;
    }

    const lines = rawText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length === 0) return;

    const nuevosItems = lines.map(line => {
      const cols = line.split(/\t/).map(c => c.trim());

      if (esTelefono) {
        return {
          marca: cols[0] || marca || '',
          modelo: cols[1] || modelo || '',
          imei1: cols[2] || '',
          imei2: cols[3] || '',
          serial: cols[4] || '' // Etiqueta Pegatina
        };
      } else if (esLinea) {
        const tChip = cols[1] && cols[1].toUpperCase().includes('ESIM') ? 'eSIM' : 'SIM';
        return {
          marca: cols[0] || marca || '',
          tipoChip: tChip,
          numero: cols[2] || '',
          iccid: cols[3] || ''
        };
      } else {
        return {
          marca: cols[0] || marca || '',
          modelo: cols[1] || modelo || '',
          serial: cols[2] || cols[0] || ''
        };
      }
    });

    const { indicesErrores, mensajeError } = validarDuplicados(nuevosItems);

    setLoteItems(nuevosItems);
    setSerialesConError(indicesErrores);
    setShowPasteModal(false);

    if (indicesErrores.length > 0) {
      mostrarToast(`Atención: ${mensajeError}`, "error", "Duplicado Detectado");
    } else {
      mostrarToast(`¡Se procesaron ${nuevosItems.length} filas desde Excel!`, "success", "Carga Exitosa");
    }
  };

  // Manejadores de Discos
  const addDisco = () => setDiscos([...discos, '']);
  const updateDisco = (idx, val) => {
    const newDiscos = [...discos];
    newDiscos[idx] = val;
    setDiscos(newDiscos);
  };
  const removeDisco = (idx) => {
    if (discos.length === 1) return;
    setDiscos(discos.filter((_, i) => i !== idx));
  };

  const construirEspecificaciones = () => {
    if (esEquipoComputo) {
      return JSON.stringify({
        cpu: cpu.trim(),
        ram: ram.trim(),
        discos: discos.filter(d => d.trim() !== ''),
        gpu: gpu.trim()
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
    return '';
  };

  
  const handleSubmitIndividual = async (e) => {
    e.preventDefault();
    const ubicacionFinal = (usaAlmacen && estado === 'En Stock') ? (depositoStock.trim() || ubicacionDefault) : null;
    const serialLimpio = serial.trim();
    setSerialIndividualError(false);

    if (serialLimpio && !esLinea) {
      const yaExiste = hardwareList.some(
        h => h.serial && h.serial.trim().toLowerCase() === serialLimpio.toLowerCase()
      );
      if (yaExiste) {
        setSerialIndividualError(true);
        mostrarToast(`El identificador / etiqueta "${serialLimpio}" ya está registrado.`, "error");
        return;
      }
    }

    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      const userRol = localStorage.getItem('currentUserRole') || 'ADMIN';

      // Guardar el depósito específico si está En Stock
      const ubicacionFinal = estado === 'En Stock' ? depositoStock : null;

      const res = await fetch('/api/hardware', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
          'x-user-rol': userRol,
          'x-user-role': userRol
        },
        body: JSON.stringify({
          codigo_activo: codigoActivo,
          tipo,
          marca,
          modelo,
          serial: serialLimpio || null,
          hostname: (esTelefono || esLinea) ? null : hostname,
          estado,
          ubicacion: ubicacionFinal,
          usuario_id: estado === 'Asignado' && usuarioId ? Number(usuarioId) : null,
          puesto_id: (estado === 'Asignado' && !esTelefono && !esLinea && puestoId) ? Number(puestoId) : null,
          especificaciones: construirEspecificaciones(),
          observaciones
        })
      });

      if (res.ok) {
        if (loadAllData) await loadAllData(true);
        setIsAddModalOpen(false);
      } else {
        const errData = await res.json();
        setSerialIndividualError(true);
        mostrarToast(errData.error || "Error al guardar el activo.", "error");
      }
    } catch (err) {
      console.error(err);
      mostrarToast("Error de conexión al servidor.", "error");
    }
  };

  const handleSubmitLote = async (e) => {
    e.preventDefault();
    const ubicacionFinal = (usaAlmacen && estado === 'En Stock') ? (depositoStock.trim() || ubicacionDefault) : null;
    
    const { indicesErrores, mensajeError } = validarDuplicados(loteItems);

    if (indicesErrores.length > 0) {
      setSerialesConError(indicesErrores);
      mostrarToast(mensajeError || "Se encontraron registros duplicados.", "error", "Error de Duplicación");
      return;
    }

    const info = window.getTipoActivoInfo ? window.getTipoActivoInfo(tipo) : null;
    const prefijoCod = info ? info.prefijo : 'EQ';

    const payload = loteItems.map((item, idx) => {
      const baseCount = hardwareList.filter(h => h.tipo === tipo).length + 1 + idx;
      const num = String(baseCount).padStart(4, '0');
      
      const marcaFinal = (item.marca || marca).trim();
      const modeloFinal = (item.modelo || item.tipoChip || modelo).trim();

      let serialFinal = null;
      let specsFinal = observaciones;

      if (esTelefono) {
        serialFinal = (item.serial && item.serial.trim() !== '' ? item.serial : `TEL-${num}`).trim();
        const imei1Val = (item.imei1 || '').trim();
        const imei2Val = (item.imei2 || '').trim();
        
        specsFinal = JSON.stringify({
          imei1: imei1Val,
          imei2: imei2Val,
          linea1_id: null,
          linea2_id: null
        });
      } else if (esLinea) {
        serialFinal = (item.numero || item.serial || '').trim();
        specsFinal = JSON.stringify({
          numero_linea: serialFinal,
          operador: marcaFinal,
          tipo_chip: modeloFinal || 'SIM',
          iccid: (item.iccid || '').trim()
        });
      } else {
        serialFinal = item.serial && item.serial.trim() !== '' ? item.serial.trim() : null;
        specsFinal = construirEspecificaciones();
      }

      return {
        codigo_activo: `INV-${prefijoCod}-${num}`,
        tipo,
        marca: marcaFinal,
        modelo: modeloFinal,
        serial: serialFinal,
        estado,
        ubicacion: ubicacionFinal,
        especificaciones: specsFinal,
        observaciones
      };
    });

    try {
      // 1. Obtener Token y Datos del Usuario Activo de forma segura
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      const userStr = localStorage.getItem('itam_user') || localStorage.getItem('usuario');
      const userObj = userStr ? JSON.parse(userStr) : null;

      const userRol = localStorage.getItem('currentUserRole') || (userObj ? userObj.rol : 'ADMIN');
      const userName = userObj ? (userObj.username || userObj.nombre) : 'Sistema';

      // 2. Fetch con timeout implícito mediante AbortController (Evita colgar la UI)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // Timeout de 15 segundos

      const res = await fetch('/api/hardware/lote', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
          'x-user-name': userName,
          'x-user-rol': userRol,
          'x-user-role': userRol
        },
        body: JSON.stringify({ items: payload }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        if (loadAllData) await loadAllData(true);
        setIsAddModalOpen(false);
      } else {
        const errData = await res.json();
        mostrarToast(errData.error || "Error al procesar el lote.", "error");
      }
    } catch (err) {
      console.error("Error al procesar carga en lote:", err);
      if (err.name === 'AbortError') {
        mostrarToast("El servidor tardó demasiado en responder. Revisa la conexión de red.", "error");
      } else {
        mostrarToast("Error de conexión al servidor.", "error");
      }
    }
  };

  const modalJSX = (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[9999] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl relative">
        
        {/* CABECERA & TOGGLE MODO */}
        <div className="p-5 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold text-base">
              <i className="fa-solid fa-circle-plus"></i>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Registrar Activo</h3>
              <p className="text-xs text-slate-400">Selecciona el modo de ingreso de equipos al sistema.</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => { setMode('individual'); setSerialesConError([]); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                mode === 'individual' ? 'bg-emerald-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-box"></i>
              <span>Individual</span>
            </button>
            <button
              type="button"
              onClick={() => { setMode('lote'); setSerialIndividualError(false); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                mode === 'lote' ? 'bg-sky-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-boxes-stacked"></i>
              <span>Por Lote / Masivo</span>
            </button>
          </div>
        </div>

        {/* MODO INDIVIDUAL */}
        {mode === 'individual' && (
          <form onSubmit={handleSubmitIndividual} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Código de Activo / Tag:</label>
                <input
                  type="text"
                  value={codigoActivo}
                  onChange={e => setCodigoActivo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Tipo de Activo:</label>
                <select
                  value={tipo}
                  onChange={e => setTipo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400 font-semibold"
                >
                  {listaTiposConfig.map(item => (
                    <option key={item.id} value={item.nombre}>
                      {item.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* CAMPOS DINÁMICOS LÍNEAS / HARDWARE */}
            {esLinea ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Proveedor / Operador:</label>
                  <input
                    type="text"
                    value={marca}
                    onChange={e => setMarca(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Tipo de Chip:</label>
                  <select
                    value={modelo}
                    onChange={e => setModelo(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400 font-semibold"
                  >
                    <option value="SIM">SIM Física</option>
                    <option value="eSIM">eSIM Virtual</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Marca:</label>
                  <input
                    type="text"
                    value={marca}
                    onChange={e => setMarca(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Modelo:</label>
                  <input
                    type="text"
                    value={modelo}
                    onChange={e => setModelo(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400"
                    required
                  />
                </div>
              </div>
            )}

            {/* IDENTIFICADOR PREDOMINANTE */}
            <div className={`grid ${esTelefono || esLinea ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  {esTelefono ? 'Etiqueta Pegatina (Pegada en el tlf):' : esLinea ? 'Número de Teléfono:' : 'Número de Serial (S/N):'}
                </label>
                <input
                  type="text"
                  value={serial}
                  onChange={e => { setSerial(e.target.value); setSerialIndividualError(false); }}
                  className={`w-full bg-slate-950 border rounded-xl px-3 py-2 font-mono transition focus:outline-none ${
                    serialIndividualError 
                      ? 'border-rose-500 text-rose-300 bg-rose-500/10 focus:border-rose-400' 
                      : 'border-slate-800 text-slate-100 focus:border-emerald-400'
                  }`}
                  required
                />
              </div>

              {!esTelefono && !esLinea && (
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Hostname (Nombre en Red):</label>
                  <input
                    type="text"
                    value={hostname}
                    onChange={e => setHostname(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
              )}
            </div>

            {/* SECCIÓN IMEIS Y LÍNEAS ASOCIADAS PARA TELÉFONOS */}
            {esTelefono && (
              <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-4">
                <div>
                  <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block mb-2">
                    <i className="fa-solid fa-mobile-screen mr-1.5"></i> Identificación IMEI del Dispositivo
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 font-semibold mb-1">IMEI 1 (Principal):</label>
                      <input
                        type="text"
                        value={imei1}
                        onChange={e => setImei1(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 font-semibold mb-1">IMEI 2 (Secundario / Dual SIM):</label>
                      <input
                        type="text"
                        value={imei2}
                        onChange={e => setImei2(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block mb-2">
                    <i className="fa-solid fa-sim-card mr-1.5"></i> Asignación de Líneas (SIM / eSIM)
                  </span>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                        Línea Principal (SIM 1):
                      </label>
                      <select
                        value={linea1Id}
                        onChange={e => setLinea1Id(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-emerald-400"
                      >
                        <option value="">Sin Línea / Sin SIM</option>
                        {lineasDisponibles.map(lin => (
                          <option key={lin.id} value={lin.id}>
                            {lin.serial} ({lin.marca} - {lin.modelo || 'SIM'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                        Línea Secundaria (SIM 2 / eSIM):
                      </label>
                      <select
                        value={linea2Id}
                        onChange={e => setLinea2Id(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-emerald-400"
                      >
                        <option value="">Sin Línea Secundaria</option>
                        {lineasDisponibles.filter(l => String(l.id) !== String(linea1Id)).map(lin => (
                          <option key={lin.id} value={lin.id}>
                            {lin.serial} ({lin.marca} - {lin.modelo || 'eSIM'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN ICCID PARA LÍNEAS */}
            {esLinea && (
              <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-3">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                  <i className="fa-solid fa-sim-card mr-1.5"></i> Datos de Serie del Chip
                </span>
                <div>
                  <label className="block text-[11px] text-slate-400 font-semibold mb-1">Número de Serie del Chip (ICCID):</label>
                  <input
                    type="text"
                    value={iccid}
                    onChange={e => setIccid(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {/* ESTADO Y SELECCIÓN DE DEPÓSITO DE STOCK */}
            <div className={`grid ${(usaAlmacen && estado === 'En Stock') ? 'grid-cols-2' : 'grid-cols-1'} gap-4`}>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Estado del Activo:</label>
                <select
                  value={estado}
                  onChange={e => {
                    setEstado(e.target.value);
                    if (e.target.value === 'En Stock') {
                      setUsuarioId('');
                      setPuestoId('');
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-400 font-semibold"
                >
                  <option value="Asignado">Asignado (En uso / Puesto / Usuario)</option>
                  {usaAlmacen && <option value="En Stock">En Stock (Almacén / Sin asignar)</option>}
                  {!usaAlmacen && <option value="En Stock">Disponible / Sin asignar</option>}
                  <option value="En Mantenimiento">En Mantenimiento / Taller</option>
                </select>
              </div>

              {usaAlmacen && estado === 'En Stock' && (
                <div>
                  <label className="block text-sky-400 font-bold mb-1">
                    <i className="fa-solid fa-warehouse mr-1.5"></i>Ubicación / Depósito Stock:
                  </label>
                  <input
                    type="text"
                    value={depositoStock}
                    onChange={e => setDepositoStock(e.target.value)}
                    placeholder="Ej: Almacén Principal, Oficina IT..."
                    className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-sky-300 focus:outline-none focus:border-sky-400 font-semibold"
                  />
                </div>
              )}
            </div>

            {/* ASIGNACIÓN DE USUARIO Y PUESTO */}
            {estado === 'Asignado' && (
              <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-3 animate-fade-in">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                  <i className="fa-solid fa-user-check mr-1.5"></i> ASIGNACIÓN DE ACTIVO
                </span>

                <div className={`grid ${esTelefono || esLinea ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                  <div>
                    <label className="block text-[11px] text-emerald-400 font-bold mb-1">
                      <i className="fa-solid fa-user mr-1"></i>Usuario Asignado:
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowUserPicker(true)}
                      className="w-full bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-xl p-2.5 text-left flex items-center justify-between transition group cursor-pointer"
                    >
                      <div className="truncate">
                        <span className="text-xs font-semibold text-slate-200 block truncate">
                          {usuarioSel ? usuarioSel.nombre_completo : 'Sin Asignar'}
                        </span>
                        {usuarioSel && (
                          <span className="text-[10px] text-sky-400 font-mono block">
                            {usuarioSel.sam_account_name}
                          </span>
                        )}
                      </div>
                      <i className="fa-solid fa-magnifying-glass text-slate-500 group-hover:text-emerald-400 text-xs ml-2"></i>
                    </button>
                  </div>

                  {!esTelefono && !esLinea && (
                    <div>
                      <label className="block text-[11px] text-sky-400 font-bold mb-1">
                        <i className="fa-solid fa-location-dot mr-1"></i>Puesto / Ubicación:
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPuestoPicker(true)}
                        className="w-full bg-slate-900 border border-slate-800 hover:border-sky-500/50 rounded-xl p-2.5 text-left flex items-center justify-between transition group cursor-pointer"
                      >
                        <div className="truncate">
                          <span className="text-xs font-bold text-sky-400 block truncate">
                            {puestoSel ? puestoSel.codigo_puesto : 'Sin Puesto / Stock'}
                          </span>
                          {puestoSel && (
                            <span className="text-[10px] text-slate-400 block">
                              Punto: {puestoSel.punto_red || 'N/A'}
                            </span>
                          )}
                        </div>
                        <i className="fa-solid fa-map-location-dot text-slate-500 group-hover:text-sky-400 text-xs ml-2"></i>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ESPECIFICACIONES TÉCNICAS CÓMPUTO */}
            {esEquipoComputo && (
              <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-microchip"></i>
                    <span>Especificaciones Técnicas (Opcional)</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1">Procesador (CPU):</label>
                    <input
                      type="text"
                      value={cpu}
                      onChange={e => setCpu(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1">Memoria RAM:</label>
                    <input
                      type="text"
                      value={ram}
                      onChange={e => setRam(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1">Tarjeta Gráfica (GPU):</label>
                    <input
                      type="text"
                      value={gpu}
                      onChange={e => setGpu(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex justify-between items-center">
                    <label className="block text-[11px] text-slate-400 font-semibold">Almacenamiento / Discos:</label>
                    <button
                      type="button"
                      onClick={addDisco}
                      className="text-[10px] bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 font-bold px-2 py-0.5 rounded-lg border border-sky-500/30 flex items-center gap-1 transition cursor-pointer"
                    >
                      <i className="fa-solid fa-plus text-[9px]"></i>
                      <span>Agregar Disco</span>
                    </button>
                  </div>

                  {discos.map((dVal, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={dVal}
                        onChange={e => updateDisco(idx, e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-sky-400 font-mono"
                      />
                      {discos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDisco(idx)}
                          className="w-7 h-7 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg flex items-center justify-center transition cursor-pointer"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-slate-400 font-bold mb-1">Observaciones / Notas:</label>
              <textarea
                rows="2"
                value={observaciones}
                onChange={e => setObservaciones(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 focus:outline-none focus:border-emerald-400"
              ></textarea>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                Guardar Activo
              </button>
            </div>
          </form>
        )}

        {/* MODO LOTE / MASIVO */}
        {mode === 'lote' && (
          <form onSubmit={handleSubmitLote} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            <div className={`grid ${(usaAlmacen && estado === 'En Stock') ? 'grid-cols-3' : 'grid-cols-2'} gap-4`}>
           <div>
             <label className="block text-slate-400 font-bold mb-1">Tipo de Activo en Lote:</label>
             <select
               value={tipo}
               onChange={e => {
                 setTipo(e.target.value);
                 setLoteItems([{}, {}]);
                 setSerialesConError([]);
               }}
               className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-sky-400 font-semibold"
             >
               {listaTiposConfig.map(item => (
                 <option key={item.id} value={item.nombre}>
                   {item.nombre}
                 </option>
               ))}
             </select>
           </div>

           <div>
             <label className="block text-slate-400 font-bold mb-1">Estado de Ingreso:</label>
             <select
               value={estado}
               onChange={e => setEstado(e.target.value)}
               className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-sky-400 font-semibold"
             >
               <option value="En Stock">{usaAlmacen ? 'En Stock (Almacén)' : 'Disponible / Sin asignar'}</option>
               <option value="En Mantenimiento">En Mantenimiento</option>
             </select>
           </div>

           {usaAlmacen && estado === 'En Stock' && (
             <div>
               <label className="block text-sky-400 font-bold mb-1">Depósito Lote:</label>
               <input
                 type="text"
                 value={depositoStock}
                 onChange={e => setDepositoStock(e.target.value)}
                 placeholder="Ej: Almacén Principal"
                 className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-sky-300 focus:outline-none focus:border-sky-400 font-semibold"
               />
             </div>
           )}
         </div>

            {/* BOTÓN SUPERIOR PEGAR DESDE EXCEL */}
            <div className="p-3 bg-slate-950/80 rounded-2xl border border-sky-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-400 flex items-center justify-center text-sm font-bold">
                  <i className="fa-solid fa-paste"></i>
                </div>
                <div>
                  <span className="font-bold text-slate-100 text-xs block">Importación Rápida desde Excel</span>
                  <span className="text-[10px] text-slate-400 block">
                    {esTelefono 
                      ? 'Formato Celdas: Marca | Modelo | IMEI 1 | IMEI 2 | Etiqueta Pegatina' 
                      : esLinea 
                        ? 'Formato Celdas: Operador | Tipo Chip | Número | ICCID' 
                        : 'Formato Celdas: Marca | Modelo | Serial'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPasteModal(true)}
                className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 whitespace-nowrap"
              >
                <i className="fa-solid fa-clipboard text-sm"></i>
                <span>Pegar desde Excel</span>
              </button>
            </div>

            <div className="space-y-3 pt-1">
              <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-100 text-xs block">Generador Masivo de Filas</span>
                  <span className="text-[10px] text-slate-400">Define cuántos equipos ingresarás en este lote</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl overflow-hidden px-2 py-1">
                    <label className="text-[11px] text-slate-400 font-bold mr-2">Total Filas:</label>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={loteItems.length}
                      onChange={e => handleSetCantidadTotal(e.target.value)}
                      className="w-16 bg-slate-950 border border-slate-800 text-sky-400 font-mono font-bold text-xs rounded-lg px-2 py-1 text-center focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handleAgregarFilas(5)}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 rounded-lg font-mono font-bold text-[11px] transition cursor-pointer"
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAgregarFilas(10)}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 rounded-lg font-mono font-bold text-[11px] transition cursor-pointer"
                    >
                      +10
                    </button>
                  </div>
                </div>
              </div>

              {/* LISTADO DINÁMICO DE FILAS DEL LOTE */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {loteItems.map((item, idx) => {
                  const info = window.getTipoActivoInfo ? window.getTipoActivoInfo(tipo) : null;
                  const prefijoCod = info ? info.prefijo : 'EQ';

                  const count = hardwareList.filter(h => h.tipo === tipo).length + 1 + idx;
                  const tag = `INV-${prefijoCod}-${String(count).padStart(4, '0')}`;
                  const tieneError = serialesConError.includes(idx);

                  return (
                    <div 
                      key={idx} 
                      className={`flex items-center gap-2 p-2 rounded-xl border transition ${
                        tieneError 
                          ? 'bg-rose-500/10 border-rose-500/60 shadow-sm shadow-rose-500/10' 
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-slate-500 font-mono w-5 text-center font-bold text-xs">{idx + 1}</span>
                      
                      <span className="font-mono text-emerald-400 font-bold text-[11px] shrink-0 w-28 bg-emerald-500/10 px-2 py-1.5 rounded border border-emerald-500/20 text-center">
                        {tag}
                      </span>

                      {/* INPUTS ADAPTATIVOS POR TIPO */}
                      {esTelefono ? (
                        <>
                          <input
                            type="text"
                            placeholder="Marca"
                            value={item.marca || ''}
                            onChange={e => updateLoteField(idx, 'marca', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
                            required
                          />
                          <input
                            type="text"
                            placeholder="Modelo"
                            value={item.modelo || ''}
                            onChange={e => updateLoteField(idx, 'modelo', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
                            required
                          />
                          <input
                            type="text"
                            placeholder="IMEI 1"
                            value={item.imei1 || ''}
                            onChange={e => updateLoteField(idx, 'imei1', e.target.value)}
                            className={`w-32 border rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none transition ${
                              tieneError 
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200' 
                                : 'bg-slate-900 border-slate-800 text-sky-300 focus:border-sky-400'
                            }`}
                          />
                          <input
                            type="text"
                            placeholder="IMEI 2"
                            value={item.imei2 || ''}
                            onChange={e => updateLoteField(idx, 'imei2', e.target.value)}
                            className={`w-32 border rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none transition ${
                              tieneError 
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200' 
                                : 'bg-slate-900 border-slate-800 text-sky-300 focus:border-sky-400'
                            }`}
                          />
                          <input
                            type="text"
                            placeholder="Etiqueta Pegatina"
                            value={item.serial || ''}
                            onChange={e => updateLoteField(idx, 'serial', e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-slate-100 text-xs focus:outline-none focus:border-sky-400"
                          />
                        </>
                      ) : esLinea ? (
                        <>
                          <input
                            type="text"
                            placeholder="Proveedor"
                            value={item.marca || ''}
                            onChange={e => updateLoteField(idx, 'marca', e.target.value)}
                            className="w-28 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-emerald-400"
                            required
                          />
                          <select
                            value={item.tipoChip || 'SIM'}
                            onChange={e => updateLoteField(idx, 'tipoChip', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-slate-100 text-xs font-semibold focus:outline-none focus:border-emerald-400"
                          >
                            <option value="SIM">SIM</option>
                            <option value="eSIM">eSIM</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Nro Telefónico"
                            value={item.numero || ''}
                            onChange={e => updateLoteField(idx, 'numero', e.target.value)}
                            className={`flex-1 border rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none transition ${
                              tieneError 
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200' 
                                : 'bg-slate-900 border-slate-800 text-emerald-300 font-bold focus:border-emerald-400'
                            }`}
                            required
                          />
                          <input
                            type="text"
                            placeholder="ICCID (Serie Chip)"
                            value={item.iccid || ''}
                            onChange={e => updateLoteField(idx, 'iccid', e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-emerald-400"
                          />
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            placeholder="Marca"
                            value={item.marca || ''}
                            onChange={e => updateLoteField(idx, 'marca', e.target.value)}
                            className="w-32 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
                            required
                          />
                          <input
                            type="text"
                            placeholder="Modelo"
                            value={item.modelo || ''}
                            onChange={e => updateLoteField(idx, 'modelo', e.target.value)}
                            className="w-36 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
                            required
                          />
                          <input
                            type="text"
                            placeholder="Número de Serial (S/N)"
                            value={item.serial || ''}
                            onChange={e => updateLoteField(idx, 'serial', e.target.value)}
                            className={`flex-1 border rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none transition ${
                              tieneError 
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200' 
                                : 'bg-slate-900 border-slate-800 text-slate-100 focus:border-sky-400'
                            }`}
                          />
                        </>
                      )}

                      {loteItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLoteRow(idx)}
                          className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <i className="fa-solid fa-trash-can text-xs"></i>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl shadow-lg shadow-sky-500/20 transition cursor-pointer"
              >
                Guardar Lote ({loteItems.length})
              </button>
            </div>
          </form>
        )}

      </div>

      {/* MINI SUB-MODAL PARA PEGAR DESDE EXCEL */}
      {showPasteModal && (
        <SubModalPegarExcel
          tipo={tipo}
          onProcesar={handleProcesarTextoExcel}
          onClose={() => setShowPasteModal(false)}
        />
      )}

      {/* SUB-MODALS */}
      {showUserPicker && (
        <SubModalBuscarUsuario
          usuariosList={usuariosList}
          departamentosList={departamentosList}
          usuarioActualId={usuarioId}
          onSelect={(uId) => { setUsuarioId(uId); setShowUserPicker(false); }}
          onClose={() => setShowUserPicker(false)}
        />
      )}

      {showPuestoPicker && (
        <SubModalBuscarPuestoCroquis
          croquisPuestos={croquisPuestos}
          svgContent={svgContent}
          puestoActualId={puestoId}
          onSelect={(pId) => { setPuestoId(pId); setShowPuestoPicker(false); }}
          onClose={() => setShowPuestoPicker(false)}
        />
      )}

      {/* TOAST DINÁMICO FLOTANTE */}
      {toastInfo && (
        <div className={`fixed bottom-6 right-6 z-[10000] px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-3 animate-slide-up max-w-sm ${
          toastInfo.type === 'success' 
            ? 'bg-emerald-500 text-slate-950 border-emerald-400' 
            : 'bg-rose-500 text-white border-rose-400'
        }`}>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            toastInfo.type === 'success' ? 'bg-slate-950/20 text-slate-950' : 'bg-white/20 text-white'
          }`}>
            <i className={`fa-solid ${toastInfo.type === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation'} text-base`}></i>
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold leading-tight">{toastInfo.title}</p>
            <p className={`text-[11px] leading-tight mt-0.5 ${toastInfo.type === 'success' ? 'text-slate-900 font-medium' : 'text-rose-100'}`}>
              {toastInfo.message}
            </p>
          </div>
          <button 
            type="button"
            onClick={() => setToastInfo(null)}
            className={`text-xs font-bold ml-1 cursor-pointer ${toastInfo.type === 'success' ? 'text-slate-950/70 hover:text-slate-950' : 'text-white/70 hover:text-white'}`}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}
    </div>
  );

  return window.ReactDOM && window.ReactDOM.createPortal 
    ? window.ReactDOM.createPortal(modalJSX, document.body)
    : modalJSX;
};

// MINI SUB-MODAL PEGAR DE EXCEL
function SubModalPegarExcel({ tipo, onProcesar, onClose }) {
  const [texto, setTexto] = useState('');

  const esTelefono = tipo === 'Teléfono';
  const esLinea = tipo === 'Líneas';

  const handlePasteSubmit = (e) => {
    e.preventDefault();
    onProcesar(texto);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[10000] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-sm font-bold">
              <i className="fa-solid fa-paste"></i>
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-100">Pegar Celdas de Excel ({tipo})</h4>
              <p className="text-[10px] text-slate-400">Copia tus celdas en Excel y pégalas directamente en el cuadro</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>

        <form onSubmit={handlePasteSubmit} className="p-4 space-y-3">
          <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-slate-300">
            <span className="font-bold text-emerald-400 block mb-1">📋 Orden de Columnas Sugerido:</span>
            <code className="text-sky-300 block font-mono">
              {esTelefono 
                ? 'Marca | Modelo | IMEI 1 | IMEI 2 | Etiqueta Pegatina' 
                : esLinea 
                  ? 'Operador | Tipo Chip | Número | ICCID' 
                  : 'Marca | Modelo | Serial (S/N)'}
            </code>
          </div>

          <div>
            <textarea
              rows="8"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Haz clic aquí y presiona Ctrl + V para pegar la lista copiada..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-emerald-400 leading-relaxed"
              autoFocus
              required
            ></textarea>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer flex items-center gap-1.5"
            >
              <i className="fa-solid fa-bolt"></i>
              <span>Procesar Celdas</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// SUBCOMPONENTES INTEGRADOS
function SubModalBuscarUsuario({ usuariosList, departamentosList, usuarioActualId, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const filtrados = usuariosList.filter(u => {
    const q = query.toLowerCase().trim();
    const coincideText = !q || (
      u.nombre_completo.toLowerCase().includes(q) ||
      (u.sam_account_name && u.sam_account_name.toLowerCase().includes(q))
    );
    const coincideDept = !deptFilter || String(u.departamento_id) === String(deptFilter);
    return coincideText && coincideDept;
  });

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[10000]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-user-gear text-emerald-400"></i>
            <span>Seleccionar Usuario</span>
          </h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>

        <div className="p-4 bg-slate-950 border-b border-slate-800 space-y-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            autoFocus
          />
          {departamentosList.length > 0 && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-400"
            >
              <option value="">Todos los Departamentos</option>
              {departamentosList.map(d => (
                <option key={d.id} value={d.id}>{d.nombre}</option>
              ))}
            </select>
          )}
        </div>

        <div className="p-2 space-y-1 overflow-y-auto flex-1">
          <button
            onClick={() => onSelect(null)}
            className="w-full p-2.5 rounded-xl border border-slate-800 hover:bg-slate-800/60 text-left flex items-center justify-between text-xs transition cursor-pointer"
          >
            <span className="text-slate-400 font-semibold">🚫 Sin Asignar / Dejar Vacío</span>
            {!usuarioActualId && <i className="fa-solid fa-check text-emerald-400"></i>}
          </button>

          {filtrados.map(u => (
            <button
              key={u.id}
              onClick={() => onSelect(u.id)}
              className={`w-full p-2.5 rounded-xl border transition text-left flex items-center justify-between cursor-pointer ${
                String(u.id) === String(usuarioActualId) ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <div>
                <div className="font-bold text-xs">{u.nombre_completo}</div>
                <div className="text-[10px] text-slate-400 font-mono">{u.sam_account_name}</div>
              </div>
              {String(u.id) === String(usuarioActualId) && <i className="fa-solid fa-circle-check text-emerald-400"></i>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SubModalBuscarPuestoCroquis({ croquisPuestos, svgContent, puestoActualId, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const dragDistanceRef = useRef(0);

  const puestosFiltrados = croquisPuestos.filter(p => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.codigo_puesto && p.codigo_puesto.toLowerCase().includes(q)) ||
      (p.punto_red && p.punto_red.toLowerCase().includes(q))
    );
  });

  const handleWheel = (e) => {
    if (e.deltaY < 0) {
      setZoomLevel(prev => Math.min(prev + 0.25, 5));
    } else {
      setZoomLevel(prev => Math.max(prev - 0.25, 0.8));
    }
  };

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragDistanceRef.current = 0;
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    dragDistanceRef.current += Math.abs(e.movementX) + Math.abs(e.movementY);
  };

  const resetView = () => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[10000]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div>
            <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <i className="fa-solid fa-map-location-dot text-sky-400"></i>
              <span>Seleccionar Puesto en Croquis</span>
            </h4>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer">&times;</button>
        </div>

        <div className="p-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 min-w-[200px] bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
          />

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 gap-1">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.8))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition flex items-center justify-center text-xs cursor-pointer"
              >
                <i className="fa-solid fa-minus"></i>
              </button>
              <span className="text-xs font-mono text-sky-400 font-bold px-2">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 5))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition flex items-center justify-center text-xs cursor-pointer"
              >
                <i className="fa-solid fa-plus"></i>
              </button>
              {(zoomLevel !== 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={resetView}
                  className="px-2 py-1 text-[10px] bg-slate-800 text-slate-400 hover:text-slate-200 rounded-lg transition cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect(null)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
            >
              🚫 Sin Puesto / Stock
            </button>
          </div>
        </div>

        <div 
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          className={`relative flex-1 bg-slate-950 overflow-hidden p-4 flex items-center justify-center min-h-[420px] select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {svgContent ? (
            <div 
              className="relative w-full h-auto max-w-3xl origin-center transition-transform duration-75 ease-out"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomLevel})` }}
            >
              <div 
                className="w-full h-auto [&>svg]:w-full [&>svg]:h-auto opacity-75 pointer-events-none"
                dangerouslySetInnerHTML={{ __html: svgContent }}
              />

              {puestosFiltrados.map((puesto) => {
                const isSel = String(puesto.id) === String(puestoActualId);
                const isOccupied = puesto.hardware_count > 0 || puesto.usuario_nombre;

                return (
                  <div
                    key={puesto.id}
                    onClick={(e) => {
                      if (dragDistanceRef.current > 5) return;
                      e.stopPropagation();
                      onSelect(puesto.id);
                    }}
                    style={{ left: `${puesto.x}%`, top: `${puesto.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group z-20 hover:z-50"
                  >
                    <div className={`w-2 h-2 rounded-full border flex items-center justify-center shadow-md transition-all duration-150 group-hover:scale-150 ${
                      isSel
                        ? 'bg-sky-400 text-slate-950 border-white ring-4 ring-sky-400/50 scale-125 animate-bounce'
                        : isOccupied
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 'bg-slate-800 text-slate-300 border-slate-600 group-hover:border-sky-400'
                    }`}>
                      <i className="fa-solid fa-circle-dot text-[4px]"></i>
                    </div>

                    <div className="absolute left-1/2 -top-6 -translate-x-1/2 hidden group-hover:flex flex-col items-center pointer-events-none z-50">
                      <div className="bg-slate-900/95 text-sky-300 font-mono text-[8px] font-bold px-1.5 py-0.5 rounded border border-slate-700 shadow-2xl whitespace-nowrap">
                        {puesto.codigo_puesto}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-slate-500 text-xs flex items-center gap-2">
              <i className="fa-solid fa-spinner animate-spin text-sky-400"></i>
              <span>Cargando Croquis...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
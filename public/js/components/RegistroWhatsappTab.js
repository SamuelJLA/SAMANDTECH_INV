// public/js/components/RegistroWhatsappTab.js

window.RegistroWhatsappTab = function RegistroWhatsappTab() {
  const [formData, setFormData] = useState({
    codigo_activo: '',             
    codigo_activo_nuevo: '',       
    destino_saliente: 'STOCK',     
    tipo_movimiento: 'REEMPLAZO',   
    usuario_id: '',
    puesto_id: '',
    ubicacion_deposito: 'Depósito Principal (Piso 4)',
    observaciones: ''
  });

  const [activoDetectado, setActivoDetectado] = useState(null);
  const [activoNuevoDetectado, setActivoNuevoDetectado] = useState(null);

  const [loadingActivo, setLoadingActivo] = useState(false);
  const [loadingActivoNuevo, setLoadingActivoNuevo] = useState(false);

  const [showScanner, setShowScanner] = useState(false);
  const [scannerTarget, setScannerTarget] = useState('principal'); 

  const [mensajeStatus, setMensajeStatus] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [puestos, setPuestos] = useState([]);

  // Cargar catálogos iniciales
  useEffect(() => {
    fetch('/api/usuarios').then(r => r.json()).then(d => setUsuarios(d || [])).catch(() => {});
    fetch('/api/croquis').then(r => r.json()).then(d => setPuestos(d || [])).catch(() => {});
  }, []);

  // Función de búsqueda optimizada (sin parpadeo)
  const buscarInfoActivo = async (codigo, esNuevo = false) => {
    if (!codigo || codigo.trim().length < 3) {
      if (!esNuevo) setActivoDetectado(null);
      else setActivoNuevoDetectado(null);
      return;
    }

    if (esNuevo) setLoadingActivoNuevo(true);
    else setLoadingActivo(true);

    try {
      const res = await fetch('/api/hardware');
      const data = await res.json();
      const encontrado = data.find(item => 
        (item.codigo_activo && item.codigo_activo.toLowerCase() === codigo.trim().toLowerCase()) ||
        (item.serial && item.serial.toLowerCase() === codigo.trim().toLowerCase())
      );

      if (encontrado) {
        if (esNuevo) {
          setActivoNuevoDetectado(encontrado);
          setFormData(prev => ({ ...prev, codigo_activo_nuevo: encontrado.codigo_activo }));
        } else {
          setActivoDetectado(encontrado);
          setFormData(prev => ({
            ...prev,
            codigo_activo: encontrado.codigo_activo,
            usuario_id: encontrado.usuario_id || prev.usuario_id,
            puesto_id: encontrado.puesto_id || prev.puesto_id
          }));
        }
        setMensajeStatus(null);
      } else {
        if (esNuevo) setActivoNuevoDetectado(null);
        else setActivoDetectado(null);
      }
    } catch (e) {
      console.error("Error buscando activo:", e);
    } finally {
      if (esNuevo) setLoadingActivoNuevo(false);
      else setLoadingActivo(false);
    }
  };

  // Debounce para Activo Saliente
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.codigo_activo) {
        buscarInfoActivo(formData.codigo_activo, false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [formData.codigo_activo]);

  // Debounce para Activo Entrante
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.codigo_activo_nuevo) {
        buscarInfoActivo(formData.codigo_activo_nuevo, true);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [formData.codigo_activo_nuevo]);

  // Manejar escaneo desde cámara
  useEffect(() => {
    let html5QrCode = null;
    if (showScanner && window.Html5Qrcode) {
      setTimeout(() => {
        html5QrCode = new window.Html5Qrcode("reader");
        html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (scannerTarget === 'nuevo') {
              setFormData(prev => ({ ...prev, codigo_activo_nuevo: decodedText }));
              buscarInfoActivo(decodedText, true);
            } else {
              setFormData(prev => ({ ...prev, codigo_activo: decodedText }));
              buscarInfoActivo(decodedText, false);
            }
            html5QrCode.stop().then(() => setShowScanner(false)).catch(() => {});
          },
          () => {}
        ).catch(err => console.error("Error al iniciar cámara:", err));
      }, 300);
    }

    return () => {
      if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch(() => {});
      }
    };
  }, [showScanner, scannerTarget]);

  // Cargar imagen desde galería
  const handleFileScan = async (e) => {
    const file = e.target.files[0];
    if (!file || !window.Html5Qrcode) return;

    const html5QrCode = new window.Html5Qrcode("reader-hidden");
    try {
      const decodedText = await html5QrCode.scanFile(file, true);
      if (scannerTarget === 'nuevo') {
        setFormData(prev => ({ ...prev, codigo_activo_nuevo: decodedText }));
        buscarInfoActivo(decodedText, true);
      } else {
        setFormData(prev => ({ ...prev, codigo_activo: decodedText }));
        buscarInfoActivo(decodedText, false);
      }
      setShowScanner(false);
    } catch (err) {
      setMensajeStatus({ tipo: 'error', texto: 'No se pudo detectar un código válido en la imagen.' });
    }
  };

  // Enviar formulario (Sin alert de browser y pasando credenciales de usuario)
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.codigo_activo) {
      setMensajeStatus({ tipo: 'warn', texto: 'Debes indicar o escanear el ID del activo principal.' });
      return;
    }

    if (formData.tipo_movimiento === 'REEMPLAZO' && !formData.codigo_activo_nuevo) {
      setMensajeStatus({ tipo: 'warn', texto: 'Para completar el REEMPLAZO debes indicar o escanear el ID del activo entrante.' });
      return;
    }

    try {
      // Capturar usuario logueado desde localStorage / Sesión
      const token = localStorage.getItem('token');
      const userObj = JSON.parse(localStorage.getItem('usuario') || '{}');
      const nombreEjecutor = userObj.nombre || userObj.nombre_completo || userObj.username || 'Samuel López';

      const res = await fetch('/api/procesar', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-name': nombreEjecutor,
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          ...formData,
          ejecutado_por: nombreEjecutor
        })
      });
      const data = await res.json();

      if (res.ok && data.ok) {
        // Mensaje limpio en UI (Sin alert de Windows)
        setMensajeStatus({ 
          tipo: 'success', 
          texto: `✅ Movimiento [${formData.tipo_movimiento}] procesado correctamente por ${nombreEjecutor}.` 
        });

        // Reset del formulario
        setFormData({
          codigo_activo: '',
          codigo_activo_nuevo: '',
          destino_saliente: 'STOCK',
          tipo_movimiento: 'REEMPLAZO',
          usuario_id: '',
          puesto_id: '',
          ubicacion_deposito: 'Depósito Principal (Piso 4)',
          observaciones: ''
        });
        setActivoDetectado(null);
        setActivoNuevoDetectado(null);

        // Auto-limpiar mensaje de éxito tras 5 segundos
        setTimeout(() => setMensajeStatus(null), 5000);
      } else {
        setMensajeStatus({ tipo: 'error', texto: '❌ Error: ' + (data.error || 'No se pudo procesar el movimiento.') });
      }
    } catch (err) {
      setMensajeStatus({ tipo: 'error', texto: '❌ Error de comunicación con el servidor.' });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* HEADER */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
        <div className="flex items-center gap-4 mb-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center text-xl">
            <i className="fa-solid fa-qrcode"></i>
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-100">Registro & Movimientos de Activos</h2>
            <p className="text-xs text-slate-400">Escaneo de ID Único, asignaciones, reemplazos y actualización de croquis.</p>
          </div>
        </div>
      </div>

      {/* NOTIFICACIÓN EN INTERFAZ EN LUGAR DE ALERT */}
      {mensajeStatus && (
        <div className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between transition-all duration-300 ${
          mensajeStatus.tipo === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
          mensajeStatus.tipo === 'warn' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
          'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          <div className="flex items-center gap-2">
            <i className={`fa-solid ${
              mensajeStatus.tipo === 'success' ? 'fa-circle-check' :
              mensajeStatus.tipo === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-xmark'
            }`}></i>
            <span>{mensajeStatus.texto}</span>
          </div>
          <button onClick={() => setMensajeStatus(null)} className="hover:opacity-75">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
        {/* TIPO DE MOVIMIENTO */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { id: 'REEMPLAZO', label: 'Reemplazo', icon: 'fa-rotate' },
            { id: 'ASIGNACION', label: 'Asignación', icon: 'fa-user-check' },
            { id: 'INGRESO_STOCK', label: 'Ingreso a Stock', icon: 'fa-box-archive' }
          ].map(tipo => (
            <button
              key={tipo.id}
              type="button"
              onClick={() => {
                setFormData({ ...formData, tipo_movimiento: tipo.id });
                setActivoNuevoDetectado(null);
              }}
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition ${
                formData.tipo_movimiento === tipo.id 
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' 
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className={`fa-solid ${tipo.icon}`}></i>
              <span>{tipo.label}</span>
            </button>
          ))}
        </div>

        {/* 1. PRIMER PASO: ID ÚNICO DEL ACTIVO SALIENTE / PRINCIPAL */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            {formData.tipo_movimiento === 'REEMPLAZO' 
              ? '1. ID Único del Activo a Retirar / Reemplazar *' 
              : '1. ID Único del Activo *'}
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Ej: INV-PC-0001"
                value={formData.codigo_activo}
                onChange={(e) => {
                  setFormData({ ...formData, codigo_activo: e.target.value });
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono uppercase"
                required
              />
              {loadingActivo && (
                <span className="absolute right-3 top-3.5 text-xs text-emerald-400 animate-pulse">
                  <i className="fa-solid fa-spinner fa-spin me-1"></i> Buscando...
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => { setScannerTarget('principal'); setShowScanner(true); }}
              className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 rounded-xl text-sm font-semibold flex items-center gap-2 transition"
            >
              <i className="fa-solid fa-camera"></i>
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>
        </div>

        {/* DETALLE DEL ACTIVO SALIENTE ENCONTRADO */}
        {activoDetectado && (
          <div className="p-4 bg-slate-950 border border-emerald-500/30 rounded-2xl space-y-2 transition-all duration-300">
            <div className="flex justify-between items-center text-xs font-bold text-emerald-400 border-b border-slate-800 pb-2">
              <span><i className="fa-solid fa-circle-check me-1"></i> Activo Saliente Encontrado</span>
              <span className="font-mono bg-emerald-500/10 px-2 py-0.5 rounded">{activoDetectado.estado}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-300">
              <div><span className="text-slate-500 block">Tipo:</span> <strong>{activoDetectado.tipo}</strong></div>
              <div><span className="text-slate-500 block">Marca/Modelo:</span> {activoDetectado.marca} {activoDetectado.modelo}</div>
              <div><span className="text-slate-500 block">Serial:</span> <span className="font-mono">{activoDetectado.serial || 'N/A'}</span></div>
            </div>
          </div>
        )}

        {/* 2. SEGUNDO PASO: DATOS DEL REEMPLAZO ENTRANTE */}
        {formData.tipo_movimiento === 'REEMPLAZO' && activoDetectado && (
          <div className="p-5 bg-slate-950/80 border border-emerald-500/20 rounded-2xl space-y-4 animate-fadeIn transition-all">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2 border-b border-slate-800 pb-2">
              <i className="fa-solid fa-right-left"></i> Datos del Reemplazo Entrante
            </h3>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                2. ID Único del Activo Nuevo / Entrante *
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Ej: INV-PC-0099"
                    value={formData.codigo_activo_nuevo}
                    onChange={(e) => {
                      setFormData({ ...formData, codigo_activo_nuevo: e.target.value });
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono uppercase"
                    required={formData.tipo_movimiento === 'REEMPLAZO'}
                  />
                  {loadingActivoNuevo && (
                    <span className="absolute right-3 top-3.5 text-xs text-emerald-400 animate-pulse">
                      <i className="fa-solid fa-spinner fa-spin me-1"></i> Buscando...
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => { setScannerTarget('nuevo'); setShowScanner(true); }}
                  className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 rounded-xl text-sm font-semibold flex items-center gap-2 transition"
                >
                  <i className="fa-solid fa-camera"></i>
                  <span className="hidden sm:inline">Escanear</span>
                </button>
              </div>
            </div>

            {activoNuevoDetectado && (
              <div className="p-3 bg-slate-900 border border-emerald-500/30 rounded-xl space-y-1 text-xs text-slate-300">
                <div className="font-bold text-emerald-400">Activo Entrante: {activoNuevoDetectado.tipo} - {activoNuevoDetectado.marca} {activoNuevoDetectado.modelo}</div>
                <div className="text-slate-400">Estado Actual: {activoNuevoDetectado.estado}</div>
              </div>
            )}

            {/* DESTINO DEL EQUIPO RETIRADO */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                ¿Qué hacer con el Equipo Saliente/Retirado?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'STOCK', label: 'Enviar a Stock', icon: 'fa-boxes-stacked' },
                  { id: 'MANTENIMIENTO', label: 'A Taller / Mant.', icon: 'fa-wrench' },
                  { id: 'BAJA', label: 'Desincorporar', icon: 'fa-trash-can' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, destino_saliente: opt.id })}
                    className={`p-2.5 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition ${
                      formData.destino_saliente === opt.id
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <i className={`fa-solid ${opt.icon}`}></i>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DESTINO (USUARIO / PUESTO / DEPOSITO) */}
        {formData.tipo_movimiento !== 'INGRESO_STOCK' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Usuario Asignado</label>
              <select
                value={formData.usuario_id}
                onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">-- Sin asignación directa --</option>
                {usuarios.map(u => (
                  <option key={u.id} value={u.id}>{u.nombre_completo} ({u.sam_account_name})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Puesto de Trabajo (Croquis)</label>
              <select
                value={formData.puesto_id}
                onChange={(e) => setFormData({ ...formData, puesto_id: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">-- Seleccionar Puesto --</option>
                {puestos.map(p => (
                  <option key={p.id} value={p.id}>{p.codigo_puesto} ({p.piso_area})</option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Ubicación de Depósito</label>
            <input
              type="text"
              value={formData.ubicacion_deposito}
              onChange={(e) => setFormData({ ...formData, ubicacion_deposito: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Motivo / Observaciones del Movimiento</label>
          <textarea
            rows="3"
            placeholder="Ej: Reemplazo por falla técnica / Migración de usuario..."
            value={formData.observaciones}
            onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 resize-none"
          ></textarea>
        </div>

        <button
          type="submit"
          className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition flex items-center justify-center gap-2"
        >
          <i className="fa-solid fa-floppy-disk"></i>
          <span>Registrar Movimiento en Inventario</span>
        </button>
      </form>

      {/* MODAL ESCÁNER */}
      {showScanner && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
                <i className="fa-solid fa-qrcode text-emerald-400"></i>
                Escanear Código ({scannerTarget === 'nuevo' ? 'Activo Entrante' : 'Activo Saliente'})
              </h3>
              <button onClick={() => setShowScanner(false)} className="text-slate-400 hover:text-slate-200">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div id="reader" className="w-full overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 min-h-[250px]"></div>
            <div id="reader-hidden" className="hidden"></div>

            <div className="pt-2">
              <label className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition">
                <i className="fa-solid fa-image"></i>
                <span>Cargar Imagen desde Galería</span>
                <input type="file" accept="image/*" onChange={handleFileScan} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
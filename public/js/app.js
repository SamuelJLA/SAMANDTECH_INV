const { useState, useEffect, useMemo } = window.React;
const UsuariosTab = window.UsuariosTab;

// ===================================================================
// CAPTURA GLOBAL DE ERRORES Y PROMESAS NO MANEJADAS (LOGGER)
// ===================================================================
window.addEventListener('error', (event) => {
  if (window.logger && typeof window.logger.error === 'function') {
    window.logger.error('Unhandled UI Error', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      errorStack: event.error ? event.error.stack : null
    });
  } else {
    console.error('[Unhandled Error]', event.message, event);
  }
});

window.addEventListener('unhandledrejection', (event) => {
  const reasonStr = String(event.reason?.message || event.reason || '');
  if (reasonStr.includes('/api/logs') || reasonStr.includes('Failed to fetch')) {
    return;
  }

  if (window.logger && typeof window.logger.error === 'function') {
    try {
      window.logger.error('Unhandled Promise Rejection', {
        reason: event.reason ? (event.reason.message || event.reason) : 'Desconocido',
        stack: event.reason ? event.reason.stack : null
      });
    } catch (e) {
      console.error('[Logger Fallback]', event.reason);
    }
  } else {
    console.error('[Unhandled Rejection]', event.reason);
  }
});

// Helper de permisos blindado
const tienePermisoModulo = (usuario, moduloKey) => {
  if (!usuario) return false;
  
  const rol = (usuario.rol || '').toUpperCase();
  
  if (
    rol === 'ADMIN' || 
    rol === 'ADMINISTRADOR' || 
    rol === 'TEC' || 
    rol === 'ANALISTA' || 
    rol === 'TÉCNICO IT'
  ) {
    return true;
  }

  if (usuario.permisos_custom_json) {
    let modulos = usuario.permisos_custom_json;
    if (typeof modulos === 'string') {
      try { modulos = JSON.parse(modulos); } catch (e) { modulos = {}; }
    }
    if (modulos.modulos) {
      modulos = modulos.modulos;
    }

    const valorModulo = modulos[moduloKey];

    if (valorModulo !== undefined && valorModulo !== null) {
      if (typeof valorModulo === 'object') {
        return !!(valorModulo.ver ?? valorModulo.acceso);
      }
      return !!valorModulo;
    }
  }

  return moduloKey === 'dashboard'; 
};

const puedeEditar = (usuario) => {
  if (!usuario || !usuario.rol) return false;
  const r = usuario.rol.toUpperCase();
  return (
    r === 'ADMIN' || 
    r === 'ADMINISTRADOR' || 
    r === 'TEC' || 
    r === 'ANALISTA' || 
    r === 'TÉCNICO IT'
  );
};

// Referencias explícitas desde window
const LoginView = window.LoginView;
const ModalConfirmacion = window.ModalConfirmacion;
const ModalUser360Internal = window.ModalUser360Internal;
const ModalEditarInsumo = window.ModalEditarInsumo;
const ModalGestionCategorias = window.ModalGestionCategorias;
const ModalDepartamentos = window.ModalDepartamentos;
const ModalNuevoActivo = window.ModalNuevoActivo;
const ModalNuevoUsuario = window.ModalNuevoUsuario;
const ModalHardware360 = window.ModalHardware360;
const CroquisTab = window.CroquisTab;
const HardwareTab = window.HardwareTab;
const ConsumiblesTab = window.ConsumiblesTab;
const ModalPapeleraRetencion = window.ModalPapeleraRetencion;
const ModalConfiguracion = window.ModalConfiguracion;

const fetchJson = async (url, options = {}) => {
  const token = localStorage.getItem('itam_token');
  const userStr = localStorage.getItem('itam_user');
  let user = null;
  try {
    user = userStr ? JSON.parse(userStr) : null;
  } catch (e) {
    user = null;
  }
  
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  
  if (user) {
    const resolvedName = user.nombre_completo || user.nombre || user.username;
    if (resolvedName && resolvedName !== 'undefined' && resolvedName !== 'null') {
      headers['x-user-name'] = String(resolvedName).trim();
    }
    
    const resolvedRol = user.rol || user.rolBD || user.rolFrontend;
    if (resolvedRol && resolvedRol !== 'undefined' && resolvedRol !== 'null') {
      headers['x-user-rol'] = String(resolvedRol).trim();
    }
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) throw new Error(`Error ${res.status} al cargar ${url}`);
  return await res.json();
};

const renderUbicacionBadge = (ubicacion) => {
  const texto = ubicacion || 'Almacén Principal';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-sky-400 font-medium">
      <i className="fa-solid fa-boxes-packing text-sky-500"></i>
      <span>{texto}</span>
    </span>
  );
};

// CONTENEDOR FLOTANTE DE NOTIFICACIONES (TOASTS)
window.ToastContainer = function ToastContainer({ toasts }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[300] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto p-3.5 rounded-2xl border shadow-2xl backdrop-blur-md flex items-start gap-3 text-xs font-semibold animate-fade-in transition-all ${
            toast.type === 'error'
              ? 'bg-slate-900/95 border-rose-500/40 text-rose-300'
              : toast.type === 'warning'
              ? 'bg-slate-900/95 border-amber-500/40 text-amber-300'
              : 'bg-slate-900/95 border-emerald-500/40 text-emerald-300'
          }`}
        >
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-sm ${
            toast.type === 'error'
              ? 'bg-rose-500/20 text-rose-400'
              : toast.type === 'warning'
              ? 'bg-amber-500/20 text-amber-400'
              : 'bg-emerald-500/20 text-emerald-400'
          }`}>
            <i className={`fa-solid ${
              toast.type === 'error'
                ? 'fa-circle-xmark'
                : toast.type === 'warning'
                ? 'fa-triangle-exclamation'
                : 'fa-circle-check'
            }`}></i>
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <p className="font-bold text-slate-100 text-xs">{toast.title || (toast.type === 'error' ? 'Error' : 'Operación Exitosa')}</p>
            <p className="text-slate-400 text-[11px] leading-relaxed mt-0.5">{toast.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('itam_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  // Modo móvil / escáner rápido QR vs Inventario completo
  const [modoMovil, setModoMovil] = useState(() => {
    const savedMode = localStorage.getItem('itam_modo_movil');
    if (savedMode === 'true') return true;
    if (savedMode === 'false') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  });

  const [empresaConfig, setEmpresaConfig] = useState({
  razon_social: 'Gestión de Activos IT',
  plano_svg: 'plano_base.svg',
  usar_almacen: false,
  ubicacion_stock_default: 'Almacén Principal'
});

  const [disponibilidadDepto, setDisponibilidadDepto] = useState([]);
  const [editingInsumo, setEditingInsumo] = useState(null);
  const [isGestionCatOpen, setIsGestionCatOpen] = useState(false);
  const [isDptoModalOpen, setIsDptoModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [showPapelera, setShowPapelera] = useState(false);

  const validTabs = ['dashboard', 'hardware', 'consumibles', 'croquis', 'usuarios', 'registro'];

  const [currentTab, setCurrentTab] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    if (validTabs.includes(hash)) return hash;
    const savedTab = localStorage.getItem('activeTab');
    if (savedTab && validTabs.includes(savedTab)) return savedTab;
    return 'dashboard';
  });

  // Carga e higiene de datos de usuario y configuración corporativa al iniciar
  useEffect(() => {
    if (currentUser && currentUser.id) {
      fetch(`/api/auth/users/${currentUser.id}/permisos`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.permisos_custom_json) {
            setCurrentUser(prev => {
              const updated = { ...prev, permisos_custom_json: data.permisos_custom_json };
              localStorage.setItem('itam_user', JSON.stringify(updated));
              return updated;
            });
          }
        })
        .catch(err => console.error("Error actualizando sesión:", err));

      loadAllData();

      fetchJson('/api/configuracion')
        .then(cfg => {
          if (cfg && cfg.razon_social) {
            setEmpresaConfig(cfg);
          }
          if (cfg && cfg.plano_svg) {
            return fetch(`/${cfg.plano_svg}`).then(res => res.ok ? res.text() : '');
          }
          return '';
        })
        .then(data => { if (data) setSvgContent(data); })
        .catch(() => { /* Sin plano personalizado cargado aún */ });
    }
  }, [currentUser?.id]);

  useEffect(() => {
  if (!empresaConfig.usar_almacen && currentTab === 'consumibles') {
    setCurrentTab('dashboard');
  }
}, [empresaConfig.usar_almacen, currentTab]);

  // ACTUALIZACIÓN MULTI-USUARIO EN TIEMPO REAL
  useEffect(() => {
    const handleActualizacionesMultiUsuario = () => {
      loadAllData(true);
    };

    window.addEventListener('inventario_actualizado_event', handleActualizacionesMultiUsuario);
    return () => {
      window.removeEventListener('inventario_actualizado_event', handleActualizacionesMultiUsuario);
    };
  }, []);

  // ESTADO GLOBAL DE TEMA (DARK / LIGHT)
  const [theme, setTheme] = useState(() => localStorage.getItem('itam_theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
      body.classList.add('light');
      body.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
      body.classList.add('dark');
      body.classList.remove('light');
    }
    localStorage.setItem('itam_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [toasts, setToasts] = useState([]);

  const showToast = (title, message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [expandedCard, setExpandedCard] = useState(null);

  const [metrics, setMetrics] = useState({ 
    totalEquipos: 0, 
    hardwarePorTipo: [], 
    puestosLibres: 0, 
    puestosPorArea: [], 
    insumosBajoStockCount: 0, 
    insumosBajoStockList: [], 
    mantenimientoCount: 0, 
    mantenimientoList: [] 
  });
  const [hardwareList, setHardwareList] = useState([]);
  const [consumiblesList, setConsumiblesList] = useState([]);
  const [croquisPuestos, setCroquisPuestos] = useState([]);
  const [usuariosList, setUsuariosList] = useState([]);
  const [departamentosList, setDepartamentosList] = useState([]);

  const [selectedUser360, setSelectedUser360] = useState(null);
  const [selectedHardware360, setSelectedHardware360] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [svgContent, setSvgContent] = useState('');
  const [modoEdicionMap, setModoEdicionMap] = useState(false);
  const [selectedPuestoMap, setSelectedPuestoMap] = useState(null);

  const [confirmModal, setConfirmModal] = useState({ isOpen: false });

  const pedirConfirmacion = ({ title, message, onConfirm, type = "danger", confirmText = "Eliminar" }) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm, type, confirmText });
  };

  const handleLogout = () => {
    localStorage.removeItem('itam_token');
    localStorage.removeItem('itam_user');
    localStorage.removeItem('itam_modo_movil');
    setCurrentUser(null);
  };

  const globalSearchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return { hardware: [], consumibles: [], usuarios: [], puestos: [] };

    return {
      hardware: hardwareList.filter(h => 
        (h.codigo_activo && h.codigo_activo.toLowerCase().includes(q)) ||
        (h.serial && h.serial.toLowerCase().includes(q)) ||
        (h.modelo && h.modelo.toLowerCase().includes(q)) ||
        (h.marca && h.marca.toLowerCase().includes(q)) ||
        (h.usuario_nombre && h.usuario_nombre.toLowerCase().includes(q))
      ).slice(0, 4),

      consumibles: consumiblesList.filter(c => 
        (c.nombre && c.nombre.toLowerCase().includes(q)) ||
        (c.categoria && c.categoria.toLowerCase().includes(q)) ||
        (c.ubicacion_deposito && c.ubicacion_deposito.toLowerCase().includes(q))
      ).slice(0, 4),

      usuarios: usuariosList.filter(u => 
        (u.nombre_completo && u.nombre_completo.toLowerCase().includes(q)) ||
        (u.sam_account_name && u.sam_account_name.toLowerCase().includes(q)) ||
        (u.cargo && u.cargo.toLowerCase().includes(q))
      ).slice(0, 4),

      puestos: croquisPuestos.filter(p => 
        (p.codigo_puesto && p.codigo_puesto.toLowerCase().includes(q)) ||
        (p.punto_red && p.punto_red.toLowerCase().includes(q)) ||
        (p.usuario_nombre && p.usuario_nombre.toLowerCase().includes(q))
      ).slice(0, 3)
    };
  }, [searchTerm, hardwareList, consumiblesList, usuariosList, croquisPuestos]);

  const hasGlobalResults = useMemo(() => {
    return Object.values(globalSearchResults).some(arr => arr.length > 0);
  }, [globalSearchResults]);

  const openPuesto360 = async (puesto) => {
    if (!puesto) return;
    
    setSelectedHardware360(null);
    setSelectedUser360(null);
    setCurrentTab('croquis');

    try {
      const res = await fetch(`/api/croquis/puesto/${puesto.id}/detalle`);
      if (res.ok) {
        const data = await res.json();
        const puestoCompleto = {
          ...puesto,
          ip_address: data.pcPrincipal?.ip_address || puesto.ip_address,
          hostname: data.pcPrincipal?.hostname || puesto.hostname,
          usuario_nombre: data.puesto?.usuario_nombre || data.pcPrincipal?.usuario_nombre || puesto.usuario_nombre,
          usuario_id: data.puesto?.usuario_id || data.pcPrincipal?.usuario_id || puesto.usuario_id,
          hardware_id: data.pcPrincipal?.id || puesto.hardware_id,
          hardware_modelo: data.pcPrincipal?.modelo || puesto.hardware_modelo,
          hardware_serial: data.pcPrincipal?.serial || puesto.hardware_serial,
          codigo_activo: data.pcPrincipal?.codigo_activo || puesto.codigo_activo,
          autoOpen: true
        };
        setSelectedPuestoMap(puestoCompleto);
      }
    } catch (err) {
      setSelectedPuestoMap({ ...puesto, autoOpen: true });
    }
  };

  const openUser360 = async (userId) => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/usuarios/${userId}/360`);
      if (res.ok) {
        const data = await res.json();
        setSelectedHardware360(null);
        setSelectedPuestoMap(null);
        setSelectedUser360(data);
      }
    } catch (err) {
      console.error("Error conectando con la API de usuarios:", err);
    }
  };

  const openHardware360 = async (hardwareId, options = {}) => {
    if (!hardwareId) return;
    try {
      const res = await fetch(`/api/hardware/${hardwareId}/360`);
      if (res.ok) {
        const data = await res.json();
        setSelectedUser360(null);
        setSelectedPuestoMap(null);
        setSelectedHardware360({
          ...data,
          autoOpenBitacora: Boolean(options?.autoOpenBitacora)
        });
      }
    } catch (err) {
      console.error("Error conectando con la API de hardware:", err);
    }
  };

  const loadAllData = async (silencioso = false) => {
    if (!silencioso) setIsLoading(true);
    try {
      const [resMetrics, resHw, resCons, resCroq, resUsers, resDptos] = await Promise.all([
        fetchJson('/api/dashboard/metrics'),
        fetchJson('/api/hardware'),
        fetchJson('/api/consumibles'),
        fetchJson('/api/croquis'),
        fetchJson('/api/usuarios'),
        fetchJson('/api/departamentos')
      ]);

      setMetrics(resMetrics);
      setHardwareList(resHw);
      setConsumiblesList(resCons);
      setCroquisPuestos(resCroq);
      setUsuariosList(resUsers);
      setDepartamentosList(resDptos);

      try {
        const resDisp = await fetchJson('/api/croquis/disponibilidad-departamento');
        setDisponibilidadDepto(resDisp);
      } catch (e) {
        setDisponibilidadDepto([]);
      }
    } catch (err) {
      console.error('Error cargando datos:', err.message);
    } finally {
      if (!silencioso) setIsLoading(false);
    }
  };

  // ------------------------------------------------------------------
  // ENRUTADOR DIRECTO (LOGIN -> MODO MÓVIL O INVENTARIO COMPLETO)
  // ------------------------------------------------------------------

  if (!currentUser) {
    return (
      <LoginView 
        onLoginSuccess={(usuario) => {
          setCurrentUser(usuario);
        }} 
      />
    );
  }

  if (modoMovil) {
    return (
      <div className="min-h-screen bg-slate-950 p-4 sm:p-6 text-slate-100">
        <div className="max-w-4xl mx-auto mb-4 flex justify-between items-center gap-2">
          <button
            onClick={() => {
              localStorage.setItem('itam_modo_movil', 'false');
              setModoMovil(false);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-xs text-slate-200 font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <i className="fa-solid fa-desktop text-emerald-400"></i>
            <span>Ir al Inventario Completo</span>
          </button>

          <button
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <i className="fa-solid fa-right-from-bracket"></i>
            <span>Salir</span>
          </button>
        </div>

        <window.RegistroWhatsappTab />
      </div>
    );
  }

  // VISTA PRINCIPAL DEL SISTEMA DE INVENTARIO
  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">

      {/* SIDEBAR DE NAVEGACIÓN */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-sky-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-lg shadow-emerald-500/20 shrink-0">
                <i className="fa-solid fa-server"></i>
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-slate-100 text-base leading-tight truncate">SAMANDTECH</h1>
                <span className="text-xs text-emerald-400 font-medium tracking-wide block truncate">
                  {empresaConfig.razon_social}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                localStorage.setItem('itam_modo_movil', 'true');
                setModoMovil(true);
              }}
              title="Abrir Modo Escáner QR / Movimientos"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 transition text-xs cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-qrcode"></i>
            </button>
          </div>

          <nav className="p-3 space-y-1">
            <p className="px-3 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Menú Principal</p>

            {tienePermisoModulo(currentUser, 'dashboard') && (
              <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${currentTab === 'dashboard' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}>
                <i className="fa-solid fa-chart-pie w-5 text-center"></i>
                <span>Dashboard General</span>
              </button>
            )}

            {tienePermisoModulo(currentUser, 'hardware') && (
              <button onClick={() => setCurrentTab('hardware')} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${currentTab === 'hardware' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}>
                <div className="flex items-center gap-3">
                  <i className="fa-solid fa-desktop w-5 text-center"></i>
                  <span>Equipos y Hardware</span>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">{hardwareList.length}</span>
              </button>
            )}

            {empresaConfig.usar_almacen && tienePermisoModulo(currentUser, 'consumibles') && (
              <button onClick={() => setCurrentTab('consumibles')} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${currentTab === 'consumibles' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}>
                <div className="flex items-center gap-3">
                  <i className="fa-solid fa-warehouse w-5 text-center"></i>
                  <span>Stock y Almacén</span>
                </div>
                {metrics.insumosBajoStockCount > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold">{metrics.insumosBajoStockCount}</span>
                )}
              </button>
            )}

            <p className="px-3 pt-4 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Mapeo & Usuarios</p>

            {tienePermisoModulo(currentUser, 'croquis') && (
              <button onClick={() => setCurrentTab('croquis')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${currentTab === 'croquis' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}>
                <i className="fa-solid fa-map-location-dot w-5 text-center"></i>
                <span>Croquis</span>
              </button>
            )}

            {tienePermisoModulo(currentUser, 'usuarios') && (
              <button onClick={() => setCurrentTab('usuarios')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${currentTab === 'usuarios' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}>
                <i className="fa-solid fa-users w-5 text-center"></i>
                <span>Colaboradores</span>
              </button>
            )}
          </nav>
        </div>

        {/* AJUSTES DE SISTEMA Y CERRAR SESIÓN */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60 space-y-2">
          <button
            onClick={() => setIsConfigModalOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition border border-transparent hover:border-slate-800"
          >
            <i className="fa-solid fa-gear text-emerald-400 w-4 text-center"></i>
            <span>Ajustes y Sistema</span>
          </button>

          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold text-xs shrink-0">
                {currentUser?.nombre ? currentUser.nombre.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-200 truncate">
                  {currentUser?.nombre_completo || currentUser?.nombre || currentUser?.username}
                </p>
                <span className="text-[10px] text-emerald-400 font-mono font-semibold block uppercase">
                  {currentUser?.rol === 'ADMIN' ? 'ADMINISTRADOR' : currentUser?.rol}
                </span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar Sesión"
              className="w-7 h-7 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center text-xs transition shrink-0"
            >
              <i className="fa-solid fa-right-from-bracket"></i>
            </button>
          </div>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* HEADER CON BUSCADOR GLOBAL */}
        <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur px-6 flex items-center justify-between gap-4 shrink-0 relative z-[100]">
          
          <div className="relative flex-1 max-w-xl">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
              <input
                type="text"
                placeholder="Buscar global: Hardware, Consumibles, Colaboradores o Puestos..."
                value={searchTerm}
                onFocus={() => setIsSearchFocused(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setIsSearchFocused(true);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 transition shadow-inner"
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs font-bold"
                >
                  &times;
                </button>
              )}
            </div>

            {/* DROPDOWN BÚSQUEDA GLOBAL */}
            {isSearchFocused && searchTerm.trim().length > 0 && (
              <>
                <div className="fixed inset-0 z-[110]" onClick={() => setIsSearchFocused(false)}></div>

                <div className="absolute left-0 right-0 top-full mt-2 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-[120] max-h-[75vh] overflow-y-auto divide-y divide-slate-800/80 animate-fade-in">
                  
                  {!hasGlobalResults ? (
                    <div className="p-6 text-center text-xs text-slate-500 italic">
                      <i className="fa-solid fa-circle-question text-lg text-slate-600 block mb-2"></i>
                      No se encontraron coincidencias para "{searchTerm}"
                    </div>
                  ) : (
                    <>
                      {globalSearchResults.hardware.length > 0 && (
                        <div className="p-2 space-y-1">
                          <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <i className="fa-solid fa-desktop text-emerald-400"></i>
                            <span>Equipos y Hardware ({globalSearchResults.hardware.length})</span>
                          </div>
                          {globalSearchResults.hardware.map(hw => (
                            <div
                              key={hw.id}
                              onClick={() => {
                                openHardware360(hw.id);
                                setIsSearchFocused(false);
                              }}
                              className="p-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 cursor-pointer flex items-center justify-between text-xs transition group"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase font-mono">
                                  HARDWARE
                                </span>
                                <div>
                                  <span className="font-bold text-slate-200 group-hover:text-emerald-300 transition">{hw.marca} {hw.modelo}</span>
                                  <span className="text-slate-500 block font-mono text-[10px]">
                                    S/N: {hw.serial || 'N/A'} {hw.usuario_nombre ? `• Asignado a: ${hw.usuario_nombre}` : ''}
                                  </span>
                                </div>
                              </div>
                              <span className="font-mono text-xs font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20">
                                {hw.codigo_activo}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.usuarios.length > 0 && (
                        <div className="p-2 space-y-1">
                          <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <i className="fa-solid fa-users text-sky-400"></i>
                            <span>Colaboradores ({globalSearchResults.usuarios.length})</span>
                          </div>
                          {globalSearchResults.usuarios.map(u => (
                            <div
                              key={u.id}
                              onClick={() => {
                                openUser360(u.id);
                                setIsSearchFocused(false);
                              }}
                              className="p-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 cursor-pointer flex items-center justify-between text-xs transition group"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[10px] font-bold uppercase font-mono">
                                  USUARIO
                                </span>
                                <div>
                                  <span className="font-bold text-slate-200 group-hover:text-sky-300 transition">{u.nombre_completo}</span>
                                  <span className="text-slate-500 block text-[10px]">{u.cargo || 'Sin cargo'}</span>
                                </div>
                              </div>
                              <span className="font-mono text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                                {u.sam_account_name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.consumibles.length > 0 && (
                        <div className="p-2 space-y-1">
                          <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <i className="fa-solid fa-boxes-packing text-amber-400"></i>
                            <span>Stock y Consumibles ({globalSearchResults.consumibles.length})</span>
                          </div>
                          {globalSearchResults.consumibles.map(c => (
                            <div
                              key={c.id}
                              onClick={() => {
                                setCurrentTab('consumibles');
                                setEditingInsumo(c);
                                setIsSearchFocused(false);
                              }}
                              className="p-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 cursor-pointer flex items-center justify-between text-xs transition group"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold uppercase font-mono">
                                  STOCK
                                </span>
                                <div>
                                  <span className="font-bold text-slate-200 group-hover:text-amber-300 transition">{c.nombre}</span>
                                  <span className="text-slate-500 block text-[10px]">{c.categoria} • {c.ubicacion_deposito}</span>
                                </div>
                              </div>
                              <span className="font-bold text-xs text-slate-100 bg-slate-800 px-2 py-0.5 rounded font-mono">
                                Stock: {c.stock_actual}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.puestos.length > 0 && (
                        <div className="p-2 space-y-1">
                          <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <i className="fa-solid fa-map-location-dot text-indigo-400"></i>
                            <span>Puestos Croquis ({globalSearchResults.puestos.length})</span>
                          </div>
                          {globalSearchResults.puestos.map(p => (
                            <div
                              key={p.id}
                              onClick={() => {
                                openPuesto360(p);
                                setIsSearchFocused(false);
                              }}
                              className="p-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 cursor-pointer flex items-center justify-between text-xs transition group"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase font-mono">
                                  CROQUIS
                                </span>
                                <div>
                                  <span className="font-bold text-slate-200 group-hover:text-indigo-300 transition">Puesto {p.codigo_puesto}</span>
                                  <span className="text-slate-500 block text-[10px]">Jack / Red: {p.punto_red || 'N/A'}</span>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                                Ver Ficha
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-2 border border-slate-700 transition cursor-pointer"
              title={`Cambiar a modo ${theme === 'dark' ? 'claro' : 'oscuro'}`}
            >
              <i className={`fa-solid ${theme === 'dark' ? 'fa-sun text-amber-400' : 'fa-moon text-sky-400'}`}></i>
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
              </span>
            </button>

            {puedeEditar(currentUser) && (
              <button 
                onClick={() => setIsDptoModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-2 border border-slate-700 transition">
                <i className="fa-solid fa-building text-slate-400"></i>
                <span>Gestionar Dptos</span>
              </button>
            )}

            {puedeEditar(currentUser) && (
              <button 
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition">
                <i className="fa-solid fa-plus text-sm"></i>
                <span>Nuevo Activo</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">

          {isLoading ? (
            <div className="flex items-center justify-center h-64 text-emerald-400 gap-3 font-semibold">
              <i className="fa-solid fa-spinner animate-spin text-2xl"></i>
              <span>Cargando sistema de inventario...</span>
            </div>
          ) : (
            <>
              {currentTab === 'dashboard' && (
                <div className="space-y-6">
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${empresaConfig.usar_almacen ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
                    <div onClick={() => setExpandedCard(expandedCard === 'equipos' ? null : 'equipos')} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-emerald-500/40 transition">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        <span>Total Activos</span>
                        <i className={`fa-solid ${expandedCard === 'equipos' ? 'fa-chevron-up text-emerald-400' : 'fa-chevron-down'}`}></i>
                      </div>
                      <div className="text-3xl font-extrabold text-slate-100">{metrics.totalEquipos}</div>
                      <div className="text-xs text-emerald-400 mt-2">Haz clic para ver desglose por tipo</div>
                    </div>

                    <div onClick={() => setExpandedCard(expandedCard === 'puestos' ? null : 'puestos')} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-sky-500/40 transition">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        <span>Puestos Disponibles</span>
                        <i className={`fa-solid ${expandedCard === 'puestos' ? 'fa-chevron-up text-sky-400' : 'fa-chevron-down'}`}></i>
                      </div>
                      <div className="text-3xl font-extrabold text-slate-100">{metrics.puestosLibres}</div>
                      <div className="text-xs text-sky-400 mt-2">Ver disponibilidad por área</div>
                    </div>
                    
                    {empresaConfig.usar_almacen && (
                      <div onClick={() => setExpandedCard(expandedCard === 'insumos' ? null : 'insumos')} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-amber-500/40 transition">
                        <div className="flex justify-between items-center text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                          <span>Alertas Insumos</span>
                          <i className={`fa-solid ${expandedCard === 'insumos' ? 'fa-chevron-up text-amber-400' : 'fa-chevron-down'}`}></i>
                        </div>
                        <div className="text-3xl font-extrabold text-slate-100">{metrics.insumosBajoStockCount}</div>
                        <div className="text-xs text-amber-400 mt-2">Ver lista por reabastecer</div>
                      </div>
                    )}

                    <div onClick={() => setExpandedCard(expandedCard === 'mantenimiento' ? null : 'mantenimiento')} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-rose-500/40 transition">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        <span>En Mantenimiento</span>
                        <i className={`fa-solid ${expandedCard === 'mantenimiento' ? 'fa-chevron-up text-rose-400' : 'fa-chevron-down'}`}></i>
                      </div>
                      <div className="text-3xl font-extrabold text-slate-100">{metrics.mantenimientoCount}</div>
                      <div className="text-xs text-rose-400 mt-2">Equipos en revisión técnica</div>
                    </div>
                  </div>
                  {expandedCard === 'equipos' && (
                    <div className="p-5 rounded-2xl bg-slate-900 border border-emerald-500/30">
                      <h4 className="font-bold text-emerald-400 text-sm mb-3"><i className="fa-solid fa-list-check mr-2"></i>Desglose Total de Equipos</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        {metrics.hardwarePorTipo.map((item, idx) => (
                          <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                            <span className="text-slate-400">{item.tipo}s:</span>
                            <span className="font-bold text-slate-100 float-right text-sm">{item.cantidad}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {expandedCard === 'puestos' && (
                    <div className="p-5 rounded-2xl bg-slate-900 border border-sky-500/30 space-y-3 animate-fade-in">
                      <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                        <h4 className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-2">
                          <i className="fa-solid fa-building"></i>
                          <span>Disponibilidad por Departamento</span>
                        </h4>
                        <span className="text-[10px] text-slate-500 font-mono">Total Áreas: {disponibilidadDepto.length}</span>
                      </div>

                      {disponibilidadDepto.length === 0 ? (
                        <p className="text-xs text-slate-500 italic p-2">No hay datos de puestos mapeados por departamento.</p>
                      ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[280px] overflow-y-auto pr-1">
                          {disponibilidadDepto.map(item => (
                            <div 
                              key={item.id} 
                              className="p-3 bg-slate-950 border border-slate-800 hover:border-sky-500/40 rounded-xl transition flex flex-col justify-between"
                            >
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                  {item.prefijo}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400 font-mono">
                                  {item.libres}/{item.total}
                                </span>
                              </div>

                              <h5 className="text-xs font-bold text-slate-200 truncate" title={item.nombre}>
                                {item.nombre}
                              </h5>

                              <div className="mt-2 flex items-center justify-between text-[10px]">
                                <span className={
                                  item.total === 0 
                                    ? 'text-slate-500 font-semibold' 
                                    : item.libres > 0 
                                      ? 'text-emerald-400 font-bold' 
                                      : 'text-rose-400 font-bold'
                                }>
                                  {item.total === 0 
                                    ? '⚪ Sin puestos' 
                                    : item.libres > 0 
                                      ? `🟢 ${item.libres} libres` 
                                      : '🔴 Agotado'}
                                </span>
                                <span className="text-slate-500">{item.ocupados} ocupados</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {empresaConfig.usar_almacen && expandedCard === 'insumos' && (
                    <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/30">
                      <h4 className="font-bold text-amber-400 text-sm mb-3"><i className="fa-solid fa-triangle-exclamation mr-2"></i>Insumos con Stock Crítico</h4>
                      <div className="space-y-2 text-xs">
                        {metrics.insumosBajoStockList.map((item) => (
                          <div key={item.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                            <div>
                              <span className="font-bold text-slate-200">{item.nombre}</span>
                              <span className="text-slate-500 block">Categoría: {item.categoria}</span>
                            </div>
                            <span className="text-amber-400 font-bold bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                              Quedan {item.stock_actual} (Mínimo: {item.stock_minimo})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
                    <h3 className="font-bold text-slate-100 text-base mb-4">Últimos Registros de Hardware</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm text-slate-300">
                        <thead className="text-xs text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                          <tr>
                            <th className="p-3">Código</th>
                            <th className="p-3">Tipo / Modelo</th>
                            <th className="p-3">Serial</th>
                            <th className="p-3">Puesto / Ubicación</th>
                            <th className="p-3">Usuario Asignado</th>
                            <th className="p-3 text-center">Ficha</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {hardwareList.slice(0, 8).map(item => (
                            <tr key={item.id} className="hover:bg-slate-800/30 transition">
                              <td className="p-3 font-mono text-sky-400 font-bold">{item.codigo_activo}</td>
                              <td className="p-3">{item.tipo} - <span className="font-semibold text-slate-200">{item.marca} {item.modelo}</span></td>
                              <td className="p-3 font-mono text-xs text-slate-400">{item.serial || 'N/A'}</td>
                              <td className="p-3 text-xs text-slate-300">{item.codigo_puesto || 'En Stock'}</td>
                              <td className="p-3 text-slate-200">{item.usuario_nombre || 'Sin asignar'}</td>
                              <td className="p-3 text-center">
                                <button 
                                  onClick={() => openHardware360(item.id)}
                                  className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs hover:bg-emerald-500/20 transition"
                                >
                                  Ver Ficha
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {currentTab === 'hardware' && HardwareTab && (
                <HardwareTab 
                  hardwareList={hardwareList}
                  openHardware360={openHardware360}
                />
              )}

              {currentTab === 'registro' && window.RegistroWhatsappTab && (
                <window.RegistroWhatsappTab />
              )}

              {currentTab === 'consumibles' && ConsumiblesTab && (
                <ConsumiblesTab 
                  hardwareList={hardwareList}
                  consumiblesList={consumiblesList}
                  openHardware360={openHardware360}
                  setEditingInsumo={setEditingInsumo}
                  renderUbicacionBadge={renderUbicacionBadge}
                  setIsGestionCatOpen={setIsGestionCatOpen}
                  setIsAddModalOpen={setIsAddModalOpen}
                  puedeEditar={puedeEditar(currentUser)}
                />
              )}

              {currentTab === 'croquis' && (
                <CroquisTab 
                  modoEdicionMap={modoEdicionMap}
                  setModoEdicionMap={setModoEdicionMap}
                  croquisPuestos={croquisPuestos}
                  setCroquisPuestos={setCroquisPuestos}
                  setSelectedPuestoMap={setSelectedPuestoMap}
                  selectedPuestoMap={selectedPuestoMap}
                  svgContent={svgContent}
                  loadAllData={loadAllData}
                  openHardware360={openHardware360}
                  openUser360={openUser360}
                  usuariosList={usuariosList}
                  hardwareList={hardwareList}
                  departamentosList={departamentosList}
                  pedirConfirmacion={pedirConfirmacion}
                />
              )}

              {currentTab === 'usuarios' && UsuariosTab && (
                <UsuariosTab 
                  usuariosList={usuariosList}
                  departamentosList={departamentosList}
                  currentUser={currentUser}
                  puedeEditar={puedeEditar(currentUser)}
                  openUser360={openUser360}
                  loadAllData={loadAllData}
                />
              )}
            </>
          )}

        </main>
      </div>

      {selectedUser360 && (
        <ModalUser360Internal 
          selectedUser360={selectedUser360} 
          setSelectedUser360={setSelectedUser360} 
          openHardware360={openHardware360} 
          openPuesto360={openPuesto360} 
          departamentosList={departamentosList} 
          loadAllData={loadAllData} 
        />
      )}

      {selectedHardware360 && (
        <ModalHardware360 
          data={selectedHardware360} 
          onClose={() => setSelectedHardware360(null)} 
          openUser360={openUser360}
          openPuesto360={openPuesto360}
          openHardware360={openHardware360}
          departamentosList={departamentosList}
          usuariosList={usuariosList}
          croquisPuestos={croquisPuestos}
          svgContent={svgContent}
          loadAllData={loadAllData}
          pedirConfirmacion={pedirConfirmacion}
        />
      )}

      {isAddModalOpen && (
        <ModalNuevoActivo 
          setIsAddModalOpen={setIsAddModalOpen}
          hardwareList={hardwareList}
          usuariosList={usuariosList}
          croquisPuestos={croquisPuestos}
          departamentosList={departamentosList}
          svgContent={svgContent}
          empresaConfig={empresaConfig}
          loadAllData={loadAllData}
        />
      )}

      {isConfigModalOpen && (
        <ModalConfiguracion 
          onClose={() => setIsConfigModalOpen(false)}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          empresaConfig={empresaConfig}
          setEmpresaConfig={setEmpresaConfig}
          pedirConfirmacion={pedirConfirmacion}
          showToast={showToast}
        />
      )}

      <ModalConfirmacion
        config={confirmModal}
        onClose={() => setConfirmModal({ isOpen: false })}
      />

      {isGestionCatOpen && (
        <ModalGestionCategorias
          onClose={() => setIsGestionCatOpen(false)}
          consumiblesList={consumiblesList}
          loadAllData={loadAllData}
          pedirConfirmacion={pedirConfirmacion}
        />
      )}

      {editingInsumo && ModalEditarInsumo && (
        <ModalEditarInsumo
          insumo={editingInsumo}
          onClose={() => setEditingInsumo(null)}
          loadAllData={loadAllData}
        />
      )}

      {isDptoModalOpen && (
        <ModalDepartamentos
          onClose={() => setIsDptoModalOpen(false)}
          departamentosList={departamentosList}
          loadAllData={loadAllData}
          pedirConfirmacion={pedirConfirmacion}
        />
      )}

      {showPapelera && window.ModalPapeleraRetencion && (
        <window.ModalPapeleraRetencion
          onClose={() => setShowPapelera(false)}
          loadAllData={loadAllData}
        />
      )}

      <ToastContainer toasts={toasts} />

    </div>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  if (!window.__reactRoot) {
    window.__reactRoot = window.ReactDOM.createRoot(rootElement);
  }
  window.__reactRoot.render(<App />);
}
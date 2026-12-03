const { useState, useRef, useEffect } = window.React;

// ===================================================================
// NODO DE PUESTO OPTIMIZADO Y MEMOIZADO (CON INDICADOR DE COLA)
// ===================================================================
const PuestoNodo = React.memo(function PuestoNodo({
  puesto,
  isSelected,
  isMoving,
  ordenColaIndex, // <--- NUEVO
  isMatch,
  isDptoSelected,
  isDptoMatch,
  usuariosVisibles,
  totalUsuarios,
  usuarioBuscadoMatch,
  searchMapQuery,
  dragDistanceRef,
  onSelectPuesto
}) {
  const tieneHardware = puesto.hardware_count > 0 || puesto.hostname;
  const tieneUsuario = totalUsuarios > 0;

  const isOcupado = tieneHardware && tieneUsuario;
  const isHardwareDisponible = tieneHardware && !tieneUsuario;

  const [isModoCrearPin, setIsModoCrearPin] = useState(false);

  const mostrarTooltip = !isMoving && ordenColaIndex === null && (isSelected || isMatch);
  const atenuarPorDpto = isDptoSelected && !isDptoMatch;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelectPuesto(puesto);
      }}
      style={{ left: `${puesto.x}%`, top: `${puesto.y}%` }}
      className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group transition-opacity duration-300 pointer-events-auto ${
        atenuarPorDpto ? 'opacity-20 pointer-events-none' : 'opacity-100 z-30'
      } ${
        isSelected || isMatch || ordenColaIndex !== null ? 'z-40' : 'hover:z-50'
      }`}
    >
      
      {/* INSIGNIA CON EL NÚMERO DE ORDEN EN LA COLA DE MOVIMIENTO (#1, #2, #3...) */}
      {ordenColaIndex !== null && (
        <div className={`absolute -top-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-[9px] font-black font-mono shadow-lg border border-white z-50 animate-bounce ${
          ordenColaIndex === 0 
            ? 'bg-amber-400 text-slate-950 ring-4 ring-amber-400/50 scale-110' 
            : 'bg-sky-500 text-white'
        }`}>
          #{ordenColaIndex + 1}
        </div>
      )}

      {/* PIN DINÁMICO */}
      <div className={`w-3 h-3 rounded-full border flex items-center justify-center shadow-md transition-transform duration-150 group-hover:scale-125 ${
        ordenColaIndex !== null
          ? (ordenColaIndex === 0 
              ? 'bg-amber-400 text-slate-950 border-white ring-8 ring-amber-400/50 scale-150 animate-pulse'
              : 'bg-sky-500 text-white border-white ring-4 ring-sky-500/40 scale-125')
          : isMatch
            ? 'bg-amber-400 text-slate-950 border-white ring-8 ring-amber-400/50 scale-150 animate-bounce z-40'
            : isMoving
              ? 'bg-amber-400 text-slate-950 border-white ring-4 ring-amber-400/50 scale-150 animate-bounce'
              : isSelected
                ? 'bg-sky-500 text-slate-950 border-white ring-4 ring-sky-500/40 scale-125 z-30'
                : isOcupado
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : isHardwareDisponible
                    ? 'bg-slate-500 text-slate-100 border-slate-400 hover:border-slate-300'
                    : 'bg-slate-700 text-slate-400 border-slate-600 hover:border-emerald-400'
      }`}>
        <i className={`fa-solid ${tieneHardware ? 'fa-desktop' : 'fa-circle-dot'} text-[7px]`}></i>
      </div>

      {/* TOOLTIP DINÁMICO */}
      <div className={`absolute left-1/2 -top-16 -translate-x-1/2 flex-col items-center z-[100] pointer-events-none transition-all duration-150 ${
        mostrarTooltip ? 'flex opacity-100 scale-100' : 'hidden group-hover:flex'
      }`}>
        <div className="bg-slate-950/95 backdrop-blur-md text-slate-100 text-[9px] px-2.5 py-1.5 rounded-xl border border-slate-700/80 shadow-2xl flex flex-col gap-1 whitespace-nowrap min-w-max">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-1">
            <span className="text-sky-400 font-mono font-bold flex items-center gap-1 leading-tight">
              <i className="fa-solid fa-desktop text-[7px]"></i>
              <span>{puesto.hostname || puesto.codigo_activo || 'Sin Host'}</span>
            </span>

            <span className="text-emerald-400 font-mono font-bold flex items-center gap-1 leading-tight">
              <i className="fa-solid fa-location-dot text-[7px]"></i>
              <span>{puesto.codigo_puesto}</span>
            </span>
          </div>

          {usuariosVisibles.length > 0 ? (
            <div className="space-y-0.5">
              {usuariosVisibles.map((u, idx) => (
                <div key={idx} className="flex items-center gap-1 text-slate-200">
                  <i className="fa-solid fa-user text-[7px] text-emerald-400"></i>
                  <span className="font-semibold">{u.nombre_completo || u.nombre}</span>
                </div>
              ))}

              {totalUsuarios > 2 && (
                <div className="text-[7px] text-sky-400 font-mono font-bold text-center pt-0.5 border-t border-slate-800/60">
                  +{totalUsuarios - 2} usuario(s) más en mesa
                </div>
              )}
            </div>
          ) : (
            <span className="text-slate-400 italic text-[8px] flex items-center gap-1">
              <i className="fa-solid fa-user-slash text-[7px]"></i>
              <span>Puesto disponible</span>
            </span>
          )}
        </div>
        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-700 rotate-45 -mt-1"></div>
      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.isSelected === next.isSelected &&
    prev.isMoving === next.isMoving &&
    prev.ordenColaIndex === next.ordenColaIndex &&
    prev.isMatch === next.isMatch &&
    prev.isDptoSelected === next.isDptoSelected &&
    prev.isDptoMatch === next.isDptoMatch &&
    prev.searchMapQuery === next.searchMapQuery &&
    prev.puesto.x === next.puesto.x &&
    prev.puesto.y === next.puesto.y &&
    prev.puesto.hardware_count === next.puesto.hardware_count &&
    prev.totalUsuarios === next.totalUsuarios &&
    JSON.stringify(prev.usuariosVisibles) === JSON.stringify(next.usuariosVisibles) // 👈 Agregado para forzar re-render si cambia la lista visible
  );
});

function CroquisTab({ 
  modoEdicionMap, 
  setModoEdicionMap, 
  croquisPuestos = [], 
  setCroquisPuestos,
  setSelectedPuestoMap, 
  selectedPuestoMap, 
  svgContent,
  loadAllData,
  openHardware360,
  openUser360,
  usuariosList = [],
  hardwareList = [],
  departamentosList = [],
  pedirConfirmacion
}) {

  const [showEditorEstructura, setShowEditorEstructura] = useState(false);
  const [isModoCrearPin, setIsModoCrearPin] = useState(false);

  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const dragDistanceRef = useRef(0);

  const [searchMapQuery, setSearchMapQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState(''); // Filtro por Departamento
  const [puestoEnMovimiento, setPuestoEnMovimiento] = useState(null);
  const [dptoEnEdicion, setDptoEnEdicion] = useState(null);
  const [puestoVerDetalle, setPuestoVerDetalle] = useState(null);

  // ESTADOS PARA MOVER VARIOS (SECUENCIAL)
  const [showMenuMoverPin, setShowMenuMoverPin] = useState(false);
  const [isModoMoverVarios, setIsModoMoverVarios] = useState(false);
  const [puestosEnCola, setPuestosEnCola] = useState([]); // Lista ordenada de puestos a mover

  // ESTADOS DE TRANSFERENCIA Y PICKING VISUAL
  const [showModalTransferir, setShowModalTransferir] = useState(false);
  const [puestoTransferir, setPuestoTransferir] = useState(null); 
  const [isPickingDestinoMap, setIsPickingDestinoMap] = useState(false);
  const [puestoDestinoSeleccionado, setPuestoDestinoSeleccionado] = useState(null);

  // REFS PARA EVITAR CLOSURES OBSOLETOS EN REACT.MEMO
  const isPickingRef = useRef(isPickingDestinoMap);
  const puestoTransferirRef = useRef(puestoTransferir);

  useEffect(() => {
    isPickingRef.current = isPickingDestinoMap;
  }, [isPickingDestinoMap]);

  useEffect(() => {
    puestoTransferirRef.current = puestoTransferir;
  }, [puestoTransferir]);

  // ESCUCHAR ACTUALIZACIONES DEL CROQUIS EN TIEMPO REAL VÍA WEBSOCKET
  useEffect(() => {
    if (typeof window.io === 'undefined') return;
    const socket = window.io();

    socket.on('croquis_actualizado', (data) => {
      console.log("⚡ Cambio detectado en tiempo real:", data);

      if (data.tipo === 'MOVER_PUESTO') {
        // Actualizar la posición de las coordenadas del pin inmediatamente
        setCroquisPuestos(prev => prev.map(p => 
          String(p.id) === String(data.puestoId) ? { ...p, x: data.x, y: data.y } : p
        ));
      } else if (data.tipo === 'TRANSFERENCIA_COMPLETA') {
        // Recargar datos suavemente si se transfirieron equipos o usuarios
        if (loadAllData) loadAllData(true);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [loadAllData]);

  const [saveToast, setSaveToast] = useState(null);
  const [huboCambiosEnSesion, setHuboCambiosEnSesion] = useState(false);

  const currentUser = JSON.parse(localStorage.getItem('itam_user') || '{}');
  const puedeEditar = (user) => {
    if (!user || !user.rol) return false;
    const r = user.rol.toUpperCase();
    return r === 'ADMIN' || r === 'ADMINISTRADOR' || r === 'TEC' || r === 'ANALISTA' || r === 'TÉCNICO IT';
  };

  const resetView = () => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
    setSelectedDeptFilter('');
    setSearchMapQuery('');
  };

  const [ocultarDeptosEdit, setOcultarDeptosEdit] = useState(() => {
    return localStorage.getItem('croquis_ocultar_deptos') === 'true';
  });

  const [dragDeptState, setDragDeptState] = useState(null);
  const [localDeptos, setLocalDeptos] = useState([]);

  const viewportRef = useRef(null);
  const mapContainerRef = useRef(null);

  const loadZonasDeptos = async () => {
    try {
      const res = await fetch('/api/departamentos/zonas');
      if (res.ok) {
        const zonas = await res.json();
        if (zonas.length > 0) {
          setLocalDeptos(zonas);
        } else {
          setLocalDeptos(departamentosList);
        }
      } else {
        setLocalDeptos(departamentosList);
      }
    } catch (e) {
      console.error("Error cargando zonas de departamentos:", e);
      setLocalDeptos(departamentosList);
    }
  };

  useEffect(() => {
    loadZonasDeptos();
  }, [departamentosList]);

  // FUNCIONALIDAD DE ZOOM CENTRADO FOCALIZADO SUAVE (x, y)
  const hacerZoomFocalizado = (porcentajeX, porcentajeY, nivelZoom = 1.8) => {
    if (!viewportRef.current || !mapContainerRef.current) return;
    const vRect = viewportRef.current.getBoundingClientRect();
    const mRect = mapContainerRef.current.getBoundingClientRect();

    if (mRect.width === 0 || mRect.height === 0) return;

    const targetPxX = (porcentajeX / 100) * (mRect.width / zoomLevel);
    const targetPxY = (porcentajeY / 100) * (mRect.height / zoomLevel);

    const newPanX = (vRect.width / 2) - (targetPxX * nivelZoom);
    const newPanY = (vRect.height / 2) - (targetPxY * nivelZoom);

    requestAnimationFrame(() => {
      setZoomLevel(nivelZoom);
      setPan({ x: newPanX, y: newPanY });
    });
  };

  // EFECTO DE BÚSQUEDA / ZOOM AUTOMÁTICO EN BÚSQUEDA DE TEXTO Y DEPARTAMENTO
  useEffect(() => {
    const query = searchMapQuery.trim().toLowerCase();
    
    if (query.length >= 2) {
      const dptoMatch = localDeptos.find(d => {
        const n = (d.departamento_nombre || d.nombre || '').toLowerCase();
        return n.includes(query);
      });

      if (dptoMatch) {
        const centroX = (dptoMatch.x ?? 30) + ((dptoMatch.w ?? 15) / 2);
        const centroY = (dptoMatch.y ?? 30) + ((dptoMatch.h ?? 12) / 2);
        hacerZoomFocalizado(centroX, centroY, 1.4);
        return;
      }

      const puestoMatch = croquisPuestos.find(p => {
        const coincideColab = p.usuariosList && p.usuariosList.some(u => 
          (u.nombre_completo && u.nombre_completo.toLowerCase().includes(query)) ||
          (u.sam_account_name && u.sam_account_name.toLowerCase().includes(query))
        );
        return (
          (p.codigo_puesto && p.codigo_puesto.toLowerCase().includes(query)) ||
          (p.hostname && p.hostname.toLowerCase().includes(query)) ||
          (p.usuario_nombre && p.usuario_nombre.toLowerCase().includes(query)) ||
          coincideColab
        );
      });

      if (puestoMatch && puestoMatch.x && puestoMatch.y) {
        hacerZoomFocalizado(puestoMatch.x, puestoMatch.y, 1.8);
      }
    }
  }, [searchMapQuery]);

  // MANEJAR CAMBIO EN DESPLEGABLE DE DEPARTAMENTOS
  const handleSelectDeptFilter = (e) => {
    const val = e.target.value;
    setSelectedDeptFilter(val);

    if (!val) {
      resetView();
      return;
    }

    const dptoTarget = localDeptos.find(d => String(d.id) === String(val) || String(d.departamento_id) === String(val));
    if (dptoTarget) {
      const centroX = (dptoTarget.x ?? 30) + ((dptoTarget.w ?? 15) / 2);
      const centroY = (dptoTarget.y ?? 30) + ((dptoTarget.h ?? 12) / 2);
      hacerZoomFocalizado(centroX, centroY, 1.5);
    }
  };

  // LIMPIEZA ABSOLUTA DE ESTADOS DE TRANSFERENCIA
  const handleCancelarTransferencia = () => {
    setIsPickingDestinoMap(false);
    setShowModalTransferir(false);
    setPuestoTransferir(null);
    setPuestoDestinoSeleccionado(null);
    setSelectedPuestoMap(null);
    
    // Sincronizar referencias de inmediato
    isPickingRef.current = false;
    puestoTransferirRef.current = null;
  };

  // INTERCEPTAR CLIC SOBRE CUALQUIER PUESTO
  const handleSelectPuestoNodo = (puestoClick) => {
    // Si está activo el modo "Mover Varios"
    if (isModoMoverVarios) {
      setPuestosEnCola(prev => {
        const yaExiste = prev.find(p => p.id === puestoClick.id);
        if (yaExiste) {
          showNotification(`ℹ️ Puesto ${puestoClick.codigo_puesto} quitado de la cola`);
          return prev.filter(p => p.id !== puestoClick.id);
        } else {
          showNotification(`✓ Puesto ${puestoClick.codigo_puesto} agregado (#${prev.length + 1})`);
          return [...prev, puestoClick];
        }
      });
      return;
    }

    if (isPickingRef.current) {
      if (puestoTransferirRef.current && puestoClick.id === puestoTransferirRef.current.id) {
        showNotification('❌ No puedes seleccionar el mismo puesto de origen');
        return;
      }
      
      setPuestoDestinoSeleccionado(puestoClick);
      setIsPickingDestinoMap(false);
      isPickingRef.current = false;
      setSelectedPuestoMap(null);
      setShowModalTransferir(true);
      return;
    }

    if (puestoTransferirRef.current) {
      handleCancelarTransferencia();
    }
    
    setSelectedPuestoMap(puestoClick);
  };

  // EFECTO AL SELECCIONAR UN PUESTO
  useEffect(() => {
    if (selectedPuestoMap) {
      if (selectedPuestoMap.autoOpen) {
        handleVerDetallePuesto(selectedPuestoMap);
      }
      if (selectedPuestoMap.x && selectedPuestoMap.y) {
        hacerZoomFocalizado(selectedPuestoMap.x, selectedPuestoMap.y, zoomLevel);
      }
    }
  }, [selectedPuestoMap]);

  useEffect(() => {
    if (puestoVerDetalle && puestoVerDetalle.id) {
      handleVerDetallePuesto(puestoVerDetalle);
    }
  }, [croquisPuestos]);

  const obtenerUsuariosMostrar = (puesto) => {
    // 1. Unificar todas las fuentes posibles de usuarios del puesto
    let candidatos = [];

    if (Array.isArray(puesto.usuariosList) && puesto.usuariosList.length > 0) {
      candidatos = puesto.usuariosList;
    } else if (Array.isArray(puesto.usuarios) && puesto.usuarios.length > 0) {
      candidatos = puesto.usuarios;
    } else if (puesto.usuario_nombre) {
      candidatos = [{ nombre_completo: puesto.usuario_nombre }];
    }

    // 2. Filtrar nombres válidos evitando duplicados
    const mapaUnicos = new Map();

    candidatos.forEach(u => {
      if (!u) return;
      const nombreValido = (u.nombre_completo || u.nombre || u.usuario_nombre || '').trim();
      const nombreLower = nombreValido.toLowerCase();

      if (
        nombreValido !== '' &&
        nombreLower !== 'sin asignar' &&
        nombreLower !== 'puesto desocupado'
      ) {
        // Usar la ID o el nombre en minúsculas como clave única para evitar duplicados
        const key = u.id ? String(u.id) : nombreLower;
        if (!mapaUnicos.has(key)) {
          mapaUnicos.set(key, { ...u, nombre_completo: nombreValido });
        }
      }
    });

    let listaTotal = Array.from(mapaUnicos.values());

    if (listaTotal.length === 0) {
      return { usuariosVisibles: [], totalUsuarios: 0, usuarioBuscadoMatch: false };
    }

    // 3. Evaluar coincidencias con la barra de búsqueda del mapa
    const queryLimpia = searchMapQuery.trim().toLowerCase();

    let usuarioBuscadoMatch = false;
    if (queryLimpia.length > 0) {
      const coincidencia = listaTotal.find(u => {
        const n = (u.nombre_completo || u.nombre || '').toLowerCase();
        const sam = (u.sam_account_name || '').toLowerCase();
        return n.includes(queryLimpia) || sam.includes(queryLimpia);
      });

      if (coincidencia) {
        usuarioBuscadoMatch = true;
        const otros = listaTotal.filter(u => u !== coincidencia);
        const ordenados = [coincidencia, ...otros];
        return {
          usuariosVisibles: ordenados.slice(0, 2),
          totalUsuarios: listaTotal.length,
          usuarioBuscadoMatch
        };
      }
    }

    return {
      usuariosVisibles: listaTotal.slice(0, 2),
      totalUsuarios: listaTotal.length,
      usuarioBuscadoMatch: false
    };
  };

  const toggleOcultarDeptos = () => {
    setOcultarDeptosEdit(prev => {
      const nuevoVal = !prev;
      localStorage.setItem('croquis_ocultar_deptos', nuevoVal);
      return nuevoVal;
    });
  };

  const getDptoStyle = (nombre = '') => {
    const n = nombre.toUpperCase();
    if (n.includes('MEDIA') || n.includes('MARKETING')) 
      return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/40', text: 'text-emerald-400' };
    if (n.includes('PROACTIVA') || n.includes('COMUNICACION')) 
      return { bg: 'bg-amber-500/10', border: 'border-amber-500/40', text: 'text-amber-400' };
    if (n.includes('ATC') || n.includes('ATENCIÓN')) 
      return { bg: 'bg-rose-500/10', border: 'border-rose-500/40', text: 'text-rose-400' };
    if (n.includes('TALENTO') || n.includes('RRHH')) 
      return { bg: 'bg-purple-500/10', border: 'border-purple-500/40', text: 'text-purple-400' };
    if (n.includes('FINANZAS') || n.includes('PAGOS') || n.includes('NOMINA')) 
      return { bg: 'bg-cyan-500/10', border: 'border-cyan-500/40', text: 'text-cyan-400' };
    if (n.includes('JURÍDICO') || n.includes('JURIDICO')) 
      return { bg: 'bg-indigo-500/10', border: 'border-indigo-500/40', text: 'text-indigo-400' };
    if (n.includes('TEC') || n.includes('IT') || n.includes('SISTEMA')) 
      return { bg: 'bg-sky-500/10', border: 'border-sky-500/40', text: 'text-sky-400' };
    return { bg: 'bg-blue-500/10', border: 'border-blue-500/40', text: 'text-blue-400' };
  };

  const showNotification = (msg) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const toggleModoEdicion = () => {
    if (!puedeEditar(currentUser)) return;

    if (modoEdicionMap) {
      if (huboCambiosEnSesion) {
        showNotification('✓ Todos los cambios del croquis han sido guardados');
        setHuboCambiosEnSesion(false);
      }
      setPuestoEnMovimiento(null);
      setDptoEnEdicion(null);
      
      // RESETEAR MODO MOVER VARIOS AL SALIR DE EDICIÓN
      setIsModoMoverVarios(false);
      setPuestosEnCola([]);
      setShowMenuMoverPin(false);

      setOcultarDeptosEdit(false);
      setModoEdicionMap(false);
    } else {
      setModoEdicionMap(true);
    }
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheelContainer = (e) => {
      e.preventDefault();

      const zoomFactor = 1.1;
      const rect = viewport.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      setZoomLevel(prevZoom => {
        let newZoom = e.deltaY < 0 ? prevZoom * zoomFactor : prevZoom / zoomFactor;
        newZoom = Math.min(Math.max(0.4, newZoom), 3.5);

        if (newZoom === prevZoom) return prevZoom;

        const scaleChange = newZoom / prevZoom;
        setPan(prevPan => ({
          x: mouseX - (mouseX - prevPan.x) * scaleChange,
          y: mouseY - (mouseY - prevPan.y) * scaleChange
        }));

        return newZoom;
      });
    };

    viewport.addEventListener('wheel', onWheelContainer, { passive: false });

    return () => {
      viewport.removeEventListener('wheel', onWheelContainer);
    };
  }, []);

  const handleAbrirTransferencia = async (puesto) => {
    if (!puesto) return;

    // Reiniciar estados de selección previa
    setIsPickingDestinoMap(false);
    setPuestoDestinoSeleccionado(null);

    try {
      const res = await fetch(`/api/croquis/puesto/${puesto.id}/detalle`);
      if (res.ok) {
        const data = await res.json();
        setPuestoTransferir({
          ...puesto,
          equipos: data.hardware || [],
          usuarios: data.usuarios || []
        });
      } else {
        setPuestoTransferir({
          ...puesto,
          equipos: hardwareList.filter(h => Number(h.puesto_id) === Number(puesto.id))
        });
      }
      setShowModalTransferir(true);
    } catch (err) {
      console.error("Error al obtener detalle para transferencia:", err);
      setPuestoTransferir(puesto);
      setShowModalTransferir(true);
    }
  };

  const handleMouseDownViewport = (e) => {
    if (e.button !== 0 || dragDeptState) return;
    
    if (e.target.closest('.pointer-events-auto') && e.target !== viewportRef.current) {
      return;
    }

    setIsDragging(true);
    dragDistanceRef.current = 0;
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  // Manejador para reubicar el pin seleccionado al hacer clic sobre el mapa
  const handleMapClick = async (e) => {
    if (dragDistanceRef.current > 5 || !mapContainerRef.current) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const newX = parseFloat((((e.clientX - rect.left) / rect.width) * 100).toFixed(2));
    const newY = parseFloat((((e.clientY - rect.top) / rect.height) * 100).toFixed(2));

    // A) MODO CREAR NUEVO PIN CON SOLICITUD DE CÓDIGO
    if (isModoCrearPin) {
      // Calcular un código sugerido por defecto
      const sugerido = `IT-${String(croquisPuestos.length + 1).padStart(2, '0')}`;
      const codigoIngresado = window.prompt("Ingresa el código / ID para el nuevo puesto:", sugerido);

      if (codigoIngresado === null) {
        // El usuario presionó Cancelar en el prompt
        setIsModoCrearPin(false);
        return;
      }

      const codigoFinal = codigoIngresado.trim() || sugerido;

      try {
        const res = await fetch('/api/croquis/puesto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            x: newX,
            y: newY,
            piso_area: 'Piso 3',
            codigo_puesto: codigoFinal
          })
        });

        if (res.ok) {
          const data = await res.json();
          showNotification(`✓ Puesto ${data.codigo_puesto || codigoFinal} creado en (${newX}%, ${newY}%)`);
          setIsModoCrearPin(false);
          if (loadAllData) await loadAllData(true);
        } else {
          showNotification("❌ Error al guardar el nuevo puesto en la base de datos");
        }
      } catch (err) {
        console.error("Error creando nuevo pin:", err);
        showNotification("❌ Error de conexión al crear puesto");
      }
      return;
    }

    // B) MODO MOVER PUESTO(S)
    const targetPuesto = puestoEnMovimiento || (puestosEnCola.length > 0 ? puestosEnCola[0] : null);
    if (!targetPuesto) return;

    // Validar si el usuario actual tiene rol Administrador
    const userObj = JSON.parse(localStorage.getItem('itam_user') || '{}');
    const esAdmin = (userObj.rol || '').toUpperCase() === 'ADMIN' || (userObj.rol || '').toUpperCase() === 'ADMINISTRADOR';

    // En el render del formulario:
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-slate-400">
        Código / ID de Puesto {!esAdmin && <span className="text-[10px] text-slate-500">(Solo Admin)</span>}
      </label>
      <input
        type="text"
        value={codigoPuesto}
        disabled={!esAdmin} // 👈 Se deshabilita si no es Admin
        onChange={(e) => setCodigoPuesto(e.target.value)}
        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold transition ${
          !esAdmin
            ? 'bg-slate-800/50 border-slate-700/50 text-slate-500 cursor-not-allowed select-none' // 👈 Apariencia gris deshabilitada
            : 'bg-slate-950 border-slate-700 text-emerald-400 focus:border-emerald-500'
        }`}
      />
    </div>

    const activeUserName = userObj.nombre_completo || userObj.nombre || userObj.username || currentUser.username || 'Sistema';

    try {
      const res = await fetch(`/api/croquis/puesto/${targetPuesto.id}/posicion`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-name': activeUserName,
          'x-user-rol': userObj.rol || currentUser.rol || 'ADMIN'
        },
        body: JSON.stringify({ x: newX, y: newY })
      });

      if (res.ok) {
        setCroquisPuestos(prev => prev.map(p => 
          p.id === targetPuesto.id ? { ...p, x: newX, y: newY } : p
        ));

        setHuboCambiosEnSesion(true);

        if (puestoEnMovimiento) {
          showNotification(`✓ Puesto ${targetPuesto.codigo_puesto} movido a (${newX}%, ${newY}%)`);
          setPuestoEnMovimiento(null);
          setSelectedPuestoMap(null);
        } else if (puestosEnCola.length > 0) {
          const restantes = puestosEnCola.slice(1);
          setPuestosEnCola(restantes);
          
          if (restantes.length === 0) {
            setIsModoMoverVarios(false);
            showNotification(`✓ Todos los puestos han sido reubicados exitosamente`);
          } else {
            showNotification(`✓ (${restantes.length} restantes) ${targetPuesto.codigo_puesto} movido a (${newX}%, ${newY}%)`);
          }
        }

        if (loadAllData) await loadAllData(true);
      } else {
        showNotification('❌ Error al guardar la nueva posición del puesto');
      }
    } catch (err) {
      console.error("Error al mover pin:", err);
      showNotification('❌ Error de conexión al actualizar posición');
    }
  };

  const handleMouseMove = (e) => {
    if (dragDeptState && mapContainerRef.current) {
      const rect = mapContainerRef.current.getBoundingClientRect();
      const deltaXPercent = ((e.clientX - dragDeptState.startMouseX) / rect.width) * 100;
      const deltaYPercent = ((e.clientY - dragDeptState.startMouseY) / rect.height) * 100;

      setLocalDeptos(prev => prev.map(d => {
        if (d.uniqueId !== dragDeptState.uniqueId) return d;

        if (dragDeptState.mode === 'resize') {
          return {
            ...d,
            w: Math.max(1.0, parseFloat((dragDeptState.startW + deltaXPercent).toFixed(2))),
            h: Math.max(1.0, parseFloat((dragDeptState.startH + deltaYPercent).toFixed(2)))
          };
        } else if (dragDeptState.mode === 'move') {
          return {
            ...d,
            x: parseFloat((dragDeptState.startX + deltaXPercent).toFixed(2)),
            y: parseFloat((dragDeptState.startY + deltaYPercent).toFixed(2))
          };
        }
        return d;
      }));
      return;
    }

    if (!isDragging) return;
    const newX = e.clientX - dragStart.x;
    const newY = e.clientY - dragStart.y;
    dragDistanceRef.current += Math.abs(e.movementX) + Math.abs(e.movementY);
    setPan({ x: newX, y: newY });
  };

  const handleMouseUp = async () => {
    setIsDragging(false);

    if (dragDeptState) {
      const updatedDept = localDeptos.find(d => d.uniqueId === dragDeptState.uniqueId);
      if (updatedDept) {
        try {
          const endpoint = updatedDept.es_secundario === 1 
            ? `/api/departamentos/zonas/${updatedDept.id}` 
            : `/api/departamentos/${updatedDept.id}/posicion`;

          await fetch(endpoint, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              x: updatedDept.x,
              y: updatedDept.y,
              w: updatedDept.w,
              h: updatedDept.h
            })
          });
          setHuboCambiosEnSesion(true);
        } catch (err) {
          console.error("Error guardando dimensiones:", err);
        }
      }
      setDragDeptState(null);
    }
  };

  const handleStartDeptMove = (e, dept) => {
    e.stopPropagation();
    if (!modoEdicionMap || !puedeEditar(currentUser)) return;
    setDptoEnEdicion(dept);
    setDragDeptState({
      uniqueId: dept.uniqueId,
      id: dept.id,
      mode: 'move',
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: dept.x ?? 30,
      startY: dept.y ?? 30,
      startW: dept.w ?? 15,
      startH: dept.h ?? 12
    });
  };

  const handleStartDeptResize = (e, dept) => {
    e.stopPropagation();
    if (!modoEdicionMap || !puedeEditar(currentUser)) return;
    setDptoEnEdicion(dept);
    setDragDeptState({
      uniqueId: dept.uniqueId,
      id: dept.id,
      mode: 'resize',
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: dept.x ?? 30,
      startY: dept.y ?? 30,
      startW: dept.w ?? 15,
      startH: dept.h ?? 12
    });
  };

  const handleAgregarIsla = async (e, dept) => {
    e.stopPropagation();
    if (!puedeEditar(currentUser)) return;
    const dptoId = dept.departamento_id || dept.id;
    try {
      const res = await fetch(`/api/departamentos/${dptoId}/zonas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          x: (dept.x || 30) + 3,
          y: (dept.y || 30) + 3,
          w: dept.w || 12,
          h: dept.h || 10
        })
      });

      if (res.ok) {
        showNotification(`✓ Nueva isla agregada para ${dept.departamento_nombre || dept.nombre}`);
        await loadZonasDeptos();
      }
    } catch (err) {
      console.error("Error agregando bloque:", err);
    }
  };

  const handleEliminarDpto = (dept) => {
    if (!puedeEditar(currentUser)) return;

    const isSecundario = dept.es_secundario === 1;
    const nombre = dept.departamento_nombre || dept.nombre || 'Departamento';

    const confirmFn = typeof pedirConfirmacion === 'function' ? pedirConfirmacion : ({ onConfirm }) => {
      if (confirm(isSecundario ? `¿Eliminar bloque secundario de ${nombre}?` : `¿Eliminar departamento ${nombre}?`)) onConfirm();
    };

    confirmFn({
      title: isSecundario ? "Eliminar Bloque Secundario" : "Eliminar Departamento",
      message: isSecundario 
        ? `¿Deseas remover este bloque o isla secundaria del mapa para ${nombre}?`
        : `¿Estás seguro de eliminar ${nombre} del croquis y del sistema?`,
      confirmText: "Eliminar",
      type: "danger",
      onConfirm: async () => {
        try {
          const endpoint = isSecundario ? `/api/departamentos/zonas/${dept.id}` : `/api/departamentos/${dept.id}`;
          const res = await fetch(endpoint, { method: 'DELETE' });

          if (res.ok) {
            setDptoEnEdicion(null);
            setHuboCambiosEnSesion(true);
            showNotification(isSecundario ? '✓ Bloque secundario eliminado' : '✓ Departamento eliminado');
            await loadZonasDeptos();
            if (loadAllData) await loadAllData();
          }
        } catch (err) {
          console.error("Error al eliminar departamento:", err);
        }
      }
    });
  };

  const handleVerDetallePuesto = async (puesto) => {
    if (!puesto) return;
    try {
      const res = await fetch(`/api/croquis/puesto/${puesto.id}/detalle`);
      if (res.ok) {
        const data = await res.json();
        setPuestoVerDetalle({
          ...puesto,
          ip_address: data.pcPrincipal?.ip_address || puesto.ip_address,
          hostname: data.pcPrincipal?.hostname || puesto.hostname,
          usuario_nombre: data.puesto?.usuario_nombre || data.pcPrincipal?.usuario_nombre || puesto.usuario_nombre,
          usuario_id: data.puesto?.usuario_id || data.pcPrincipal?.usuario_id || puesto.usuario_id,
          hardware_id: data.pcPrincipal?.id || puesto.hardware_id,
          hardware_modelo: data.pcPrincipal?.modelo || puesto.hardware_modelo,
          hardware_serial: data.pcPrincipal?.serial || puesto.hardware_serial,
          codigo_activo: data.pcPrincipal?.codigo_activo || puesto.codigo_activo,
          usuariosList: data.usuarios || []
        });
      } else {
        setPuestoVerDetalle(puesto);
      }
    } catch (err) {
      console.error("Error al cargar detalle del puesto:", err);
      setPuestoVerDetalle(puesto);
    }
  };

  const mostrarZonasDeptos = modoEdicionMap 
    ? (!ocultarDeptosEdit && puedeEditar(currentUser))
    : (zoomLevel < 2);

  return (
    <div className="space-y-4 relative">
      
      {saveToast && (
        <div className="fixed bottom-6 right-6 bg-emerald-500 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shadow-2xl border border-emerald-300 z-[200] flex items-center gap-2 animate-bounce">
          <i className="fa-solid fa-circle-check"></i>
          <span>{saveToast}</span>
        </div>
      )}

      {/* BARRA DE HERRAMIENTAS - BUSCADOR + DESPLEGABLE */}
      <div className="flex flex-wrap justify-between items-center bg-slate-900 p-4 rounded-2xl border border-slate-800 gap-3">
        <div className="flex items-center gap-2.5 flex-1 max-w-2xl">
          <div className="relative flex-1 min-w-[200px]">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
            <input
              type="text"
              placeholder="Buscar por Puesto, Hostname o Usuario..."
              value={searchMapQuery}
              onChange={(e) => setSearchMapQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            {searchMapQuery && (
              <button 
                onClick={() => setSearchMapQuery('')} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>

          <div className="relative min-w-[180px]">
            <select
              value={selectedDeptFilter}
              onChange={handleSelectDeptFilter}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-sky-400 font-semibold focus:outline-none focus:border-sky-500 cursor-pointer appearance-none pr-8"
            >
              <option value="">🏢 Todos los Dptos</option>
              {[...departamentosList]
                .sort((a, b) => {
                  const nombreA = (a.nombre || a.departamento_nombre || '').toLowerCase();
                  const nombreB = (b.nombre || b.departamento_nombre || '').toLowerCase();
                  return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' });
                })
                .map(d => (
                  <option key={d.id} value={d.id}>
                    {d.nombre || d.departamento_nombre}
                  </option>
                ))}
            </select>
            <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10px] pointer-events-none"></i>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {(puestoEnMovimiento || dptoEnEdicion) && (
            <button
              onClick={() => { setPuestoEnMovimiento(null); setDptoEnEdicion(null); }}
              className="px-3 py-1.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold animate-pulse cursor-pointer"
            >
              Cancelar Selección
            </button>
          )}

          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
            <button
              onClick={() => setZoomLevel(prev => Math.max(prev - 0.2, 0.7))}
              className="w-8 h-8 rounded-lg bg-slate-900 text-slate-300 font-bold hover:bg-slate-800 transition flex items-center justify-center text-xs cursor-pointer"
            >
              <i className="fa-solid fa-minus"></i>
            </button>
            <span className="text-xs font-mono text-emerald-400 font-bold px-2">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel(prev => Math.min(prev + 0.2, 5))}
              className="w-8 h-8 rounded-lg bg-slate-900 text-slate-300 font-bold hover:bg-slate-800 transition flex items-center justify-center text-xs cursor-pointer"
            >
              <i className="fa-solid fa-plus"></i>
            </button>
            {(zoomLevel !== 1 || pan.x !== 0 || pan.y !== 0 || selectedDeptFilter || searchMapQuery) && (
              <button
                onClick={resetView}
                className="px-2 py-1 text-[10px] bg-slate-800 text-slate-300 hover:text-white rounded-lg transition cursor-pointer font-bold flex items-center gap-1"
                title="Restablecer vista completa"
              >
                <i className="fa-solid fa-rotate-left text-[9px]"></i>
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* BOTÓN Ocultar/Mostrar Dptos */}
          {modoEdicionMap && puedeEditar(currentUser) && (
            <button
              onClick={toggleOcultarDeptos}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border cursor-pointer ${
                ocultarDeptosEdit 
                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 hover:bg-indigo-500/30' 
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <i className={`fa-solid ${ocultarDeptosEdit ? 'fa-eye' : 'fa-eye-slash'}`}></i>
              <span>{ocultarDeptosEdit ? 'Mostrar Dptos' : 'Ocultar Dptos'}</span>
            </button>
          )}

          {/* 👈 SE ELIMINÓ EL BOTÓN "Editar Estructura" DE AQUÍ */}

          {/* BOTÓN 📍 Nuevo Pin */}
          {modoEdicionMap && puedeEditar(currentUser) && (
            <button
              onClick={() => {
                setIsModoCrearPin(!isModoCrearPin);
                setPuestoEnMovimiento(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border ${
                isModoCrearPin
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 animate-pulse'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              }`}
              title="Haz clic en este botón y luego en cualquier parte del mapa para agregar un pin"
            >
              <i className="fa-solid fa-location-dot"></i>
              <span>{isModoCrearPin ? 'Haz Clic en el Mapa...' : '+ Nuevo Pin'}</span>
            </button>
          )}

          {/* BOTÓN Modo Edición */}
          {puedeEditar(currentUser) && (
            <button
              onClick={toggleModoEdicion}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                modoEdicionMap 
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' 
                  : 'bg-slate-800 text-emerald-400 border border-emerald-500/30 hover:bg-slate-700'
              }`}
            >
              <i className="fa-solid fa-gear"></i>
              <span>{modoEdicionMap ? 'Salir de Editar' : '⚙️ Modo Edición'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ÁREA DEL PLANO / VIEWPORT */}
      <div 
        ref={viewportRef}
        onMouseDown={handleMouseDownViewport}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden min-h-[550px] flex items-center justify-center p-4 max-h-[78vh] select-none ${
          puestoEnMovimiento || isPickingDestinoMap || isModoCrearPin
            ? 'cursor-crosshair ring-2 ring-emerald-500/50' 
            : isDragging
              ? 'cursor-grabbing' 
              : 'cursor-grab'
        }`}
      >

        {/* BANNER FLOTANTE PARA MOVER VARIOS EN SECUENCIA */}
        {isModoMoverVarios && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-950 font-bold text-xs px-6 py-3 rounded-2xl shadow-2xl border-2 border-white z-[300] flex items-center gap-3 animate-fade-in">
            <i className="fa-solid fa-layer-group text-base"></i>
            <span>
              {puestosEnCola.length === 0 
                ? "Toca en el mapa los puestos que deseas reubicar para encolarlos" 
                : `Haz clic en una posición del mapa para reubicar a ${puestosEnCola[0]?.codigo_puesto} (#1 de ${puestosEnCola.length})`}
            </span>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={() => {
                  setIsModoMoverVarios(false);
                  setPuestosEnCola([]);
                  setShowMenuMoverPin(false);
                }}
                className="px-2.5 py-1 bg-slate-950 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 cursor-pointer"
              >
                Finalizar / Cancelar
              </button>
            </div>
          </div>
        )}
        
        {/* BANNER FLOTANTE DURANTE SELECCIÓN EN EL PLANO */}
        {isPickingDestinoMap && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-sky-500 text-slate-950 font-bold text-xs px-6 py-3 rounded-2xl shadow-2xl border-2 border-white z-[300] flex items-center gap-3 animate-bounce">
            <i className="fa-solid fa-hand-pointer text-base"></i>
            <span>Haz clic en el Puesto Destino dentro del croquis para la transferencia</span>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={() => {
                  setIsPickingDestinoMap(false);
                  setShowModalTransferir(true);
                }}
                className="px-2.5 py-1 bg-slate-950 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 cursor-pointer"
                title="Volver al modal de transferencia"
              >
                Volver
              </button>
              <button
                onClick={handleCancelarTransferencia}
                className="px-2.5 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                title="Cancelar completamente la transferencia"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* BANNER FLOTANTE DURANTE CREACIÓN DE PIN */}
        {isModoCrearPin && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-emerald-500 text-slate-950 font-bold text-xs px-6 py-3 rounded-2xl shadow-2xl border-2 border-white z-[300] flex items-center gap-3 animate-bounce">
            <i className="fa-solid fa-location-dot text-base"></i>
            <span>Haz clic en la ubicación del mapa donde deseas colocar el nuevo Puesto</span>
            <button
              onClick={() => setIsModoCrearPin(false)}
              className="px-2.5 py-1 bg-slate-950 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 cursor-pointer ml-2"
            >
              Cancelar
            </button>
          </div>
        )}

        {svgContent ? (
          <div
            ref={mapContainerRef}
            onClick={handleMapClick} // <--- SE AGREGA ESTE EVENTO
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoomLevel})`,
              transformOrigin: '0 0',
              transition: isDragging ? 'none' : 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              transformStyle: 'preserve-3d',
              backfaceVisibility: 'hidden',
              WebkitFontSmoothing: 'subpixel-antialiased'
            }}
            className="select-none relative"
          >
            <div 
              className="w-full h-auto [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[75vh]"
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />

            {/* 1. PUESTOS EN CROQUIS */}
            {croquisPuestos.map((puesto) => {
              const isSelected = selectedPuestoMap?.id === puesto.id;
              const isMoving = puestoEnMovimiento?.id === puesto.id;
              
              // Calcular posición en la cola de movimiento masivo
              const colaIdx = puestosEnCola.findIndex(p => p.id === puesto.id);
              const ordenColaIndex = colaIdx !== -1 ? colaIdx : null;
              
              const { usuariosVisibles, totalUsuarios, usuarioBuscadoMatch } = obtenerUsuariosMostrar(puesto);

              const q = searchMapQuery.trim().toLowerCase();
              const coincideColaborador = puesto.usuariosList && puesto.usuariosList.some(u => 
                (u.nombre_completo && u.nombre_completo.toLowerCase().includes(q)) ||
                (u.sam_account_name && u.sam_account_name.toLowerCase().includes(q))
              );

              const isMatch = q.length > 0 && (
                (puesto.codigo_puesto && puesto.codigo_puesto.toLowerCase().includes(q)) ||
                (puesto.hostname && puesto.hostname.toLowerCase().includes(q)) ||
                (puesto.punto_red && puesto.punto_red.toLowerCase().includes(q)) ||
                (puesto.usuario_nombre && puesto.usuario_nombre.toLowerCase().includes(q)) ||
                coincideColaborador ||
                usuarioBuscadoMatch
              );

              const targetDptos = localDeptos.filter(d => 
                String(d.id) === String(selectedDeptFilter) || 
                String(d.departamento_id) === String(selectedDeptFilter)
              );

              const estaDentroDeCualquierRecuadro = targetDptos.some(dpto => {
                const dptoLeft = dpto.x ?? 0;
                const dptoTop = dpto.y ?? 0;
                const dptoRight = dptoLeft + (dpto.w ?? 0);
                const dptoBottom = dptoTop + (dpto.h ?? 0);

                return (
                  puesto.x >= dptoLeft && 
                  puesto.x <= dptoRight && 
                  puesto.y >= dptoTop && 
                  puesto.y <= dptoBottom
                );
              });

              const isDptoMatch = selectedDeptFilter && (
                (puesto.departamento_id && String(puesto.departamento_id) === String(selectedDeptFilter)) ||
                estaDentroDeCualquierRecuadro
              );

              return (
                <PuestoNodo
                  key={puesto.id}
                  puesto={puesto}
                  isSelected={isSelected}
                  isMoving={isMoving}
                  ordenColaIndex={ordenColaIndex} // <--- NUEVA PROP
                  isMatch={isMatch}
                  isDptoSelected={!!selectedDeptFilter}
                  isDptoMatch={isDptoMatch}
                  usuariosVisibles={usuariosVisibles}
                  totalUsuarios={totalUsuarios}
                  usuarioBuscadoMatch={usuarioBuscadoMatch}
                  searchMapQuery={searchMapQuery}
                  dragDistanceRef={dragDistanceRef}
                  onSelectPuesto={handleSelectPuestoNodo}
                />
              );
            })}

            {/* 2. DEPARTAMENTOS / ZONAS */}
            {mostrarZonasDeptos && localDeptos.map((dept) => {
              const dptoIdKey = dept.departamento_id || dept.id;
              
              // 👁️ Verificar si este departamento fue ocultado desde Gestionar Dptos
              const ocultosStorage = JSON.parse(localStorage.getItem('dptos_ocultos_croquis') || '[]');
              const estaOcultoIndividual = ocultosStorage.includes(Number(dptoIdKey));

              // Si está oculto individualmente y no hay un filtro directo buscándolo, no renderizarlo
              if (estaOcultoIndividual && String(selectedDeptFilter) !== String(dptoIdKey)) {
                return null;
              }

              const nombreDept = dept.departamento_nombre || dept.nombre || '';
              const style = getDptoStyle(nombreDept);
              const isSelected = dptoEnEdicion?.uniqueId === dept.uniqueId;
              
              const targetDptoId = dept.departamento_id !== undefined && dept.departamento_id !== null
                ? String(dept.departamento_id)
                : String(dept.id);

              const isSelectedByFilter = Boolean(selectedDeptFilter) && (targetDptoId === String(selectedDeptFilter));

              const isMatchByQuery = searchMapQuery.trim().length >= 2 && 
                nombreDept.toLowerCase().includes(searchMapQuery.trim().toLowerCase());

              const hayFiltroActivo = Boolean(selectedDeptFilter || searchMapQuery.trim().length >= 2);
              const esElDptoBuscado = isSelectedByFilter || isMatchByQuery;
              const atenuarPorFiltro = hayFiltroActivo && !esElDptoBuscado;

              const posX = dept.x ?? 30;
              const posY = dept.y ?? 30;
              const width = dept.w ?? 20;
              const height = dept.h ?? 15;

              const esVertical = (height / width) > 3.5;
              const charLength = Math.max(1, nombreDept.length);
              const dimensionEje = esVertical ? height : width;
              const fontSizePx = Math.min(10, Math.max(6.5, Math.round((dimensionEje * 1.2) / (charLength * 0.35))));

              const esModoEdicionValido = modoEdicionMap && puedeEditar(currentUser);

              return (
                <div
                  key={dept.uniqueId}
                  onMouseDown={(e) => handleStartDeptMove(e, dept)}
                  style={{
                    left: `${posX}%`,
                    top: `${posY}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                    position: 'absolute'
                  }}
                  className={`rounded-xl border transition-all duration-300 p-0.5 flex items-center justify-center text-center overflow-visible ${
                    esModoEdicionValido ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
                  } ${
                    atenuarPorFiltro ? 'opacity-20' : 'opacity-100'
                  } ${
                    esElDptoBuscado 
                      ? 'z-[100] ring-4 ring-sky-400 border-sky-400 bg-sky-500/20 shadow-2xl scale-105' 
                      : (isSelected ? 'z-[100] ring-2 ring-amber-400 border-amber-400' : 'z-[90]')
                  } ${style.bg} ${style.border}`}
                >
                  {esModoEdicionValido && (
                    <button
                      onClick={(e) => handleAgregarIsla(e, dept)}
                      className="pointer-events-auto absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center text-[8px] font-black hover:bg-emerald-400 transition shadow z-[110] cursor-pointer"
                      title="Agregar otra isla/bloque a este departamento"
                    >
                      +
                    </button>
                  )}

                  <div className={`w-full h-full flex items-center justify-center pointer-events-none relative z-[100] ${
                    esVertical ? 'flex-col [writing-mode:vertical-rl] rotate-180' : 'flex-row'
                  }`}>
                    <div className="flex items-center justify-center gap-1 bg-slate-950/95 backdrop-blur-md px-2 py-0.5 rounded-md border border-sky-400/60 shadow-2xl max-w-full">
                      <i className={`fa-solid fa-building text-[8px] shrink-0 ${style.text}`}></i>
                      <span 
                        style={{ fontSize: `${fontSizePx}px` }}
                        className="font-black uppercase tracking-tighter leading-tight text-center text-slate-100 drop-shadow-md"
                        title={nombreDept}
                      >
                        {nombreDept}
                      </span>
                    </div>
                  </div>

                  {esModoEdicionValido && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEliminarDpto(dept);
                      }}
                      className="pointer-events-auto absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500/80 text-white flex items-center justify-center text-[7px] hover:bg-rose-600 transition shadow z-[110] cursor-pointer"
                      title="Eliminar este bloque"
                    >
                      ✕
                    </button>
                  )}

                  {esModoEdicionValido && (
                    <div
                      onMouseDown={(e) => handleStartDeptResize(e, dept)}
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-amber-400 border border-slate-950 rounded cursor-nwse-resize shadow flex items-center justify-center hover:scale-125 transition-transform z-[110] pointer-events-auto"
                      title="Arrastrar para redimensionar"
                    >
                      <i className="fa-solid fa-down-left-and-up-right-to-center text-[5px] text-slate-950"></i>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-slate-500 text-xs flex items-center gap-2 py-12">
            <i className="fa-solid fa-spinner animate-spin text-lg text-emerald-400"></i>
            <span>Cargando blueprint SVG...</span>
          </div>
        )}
      </div>

      {/* PANEL DE DETALLE INFERIOR */}
      {selectedPuestoMap && !puestoEnMovimiento && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-sky-500/30 flex justify-between items-center animate-fade-in gap-3 flex-wrap">
          <div>
            <span className="text-[10px] text-sky-400 font-bold uppercase tracking-wider">Puesto Seleccionado</span>
            <h4 className="text-sm font-bold text-slate-100">{selectedPuestoMap.codigo_puesto} ({selectedPuestoMap.piso_area || 'Piso 3'})</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Punto Red: <strong className="text-slate-200">{selectedPuestoMap.punto_red || 'N/A'}</strong> • Host: <strong className="text-sky-400 font-mono">{selectedPuestoMap.hostname || 'Sin Host'}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleVerDetallePuesto(selectedPuestoMap)}
              className="px-3.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <i className="fa-solid fa-eye"></i>
              <span>Ver Detalle</span>
            </button>

            {/* BOTÓN DE TRANSFERIR ESTACIÓN */}
            {puedeEditar(currentUser) && (
              <button
                onClick={() => handleAbrirTransferencia(selectedPuestoMap)}
                className="px-3.5 py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="Transferir equipos y usuarios a otro puesto físico"
              >
                <i className="fa-solid fa-right-left"></i>
                <span>Transferir Estación</span>
              </button>
            )}

            {/* BOTÓN CON DROPDOWN DE FLECHITA: MOVER PIN / MOVER VARIOS */}
            {modoEdicionMap && puedeEditar(currentUser) && (
              <div className="relative inline-flex rounded-xl shadow-sm">
                {/* Botón Principal: Mover Pin Individual */}
                <button
                  onClick={() => {
                    setPuestoEnMovimiento(selectedPuestoMap);
                    setShowMenuMoverPin(false);
                  }}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 rounded-l-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Mover únicamente este pin"
                >
                  <i className="fa-solid fa-arrows-up-down-left-right"></i>
                  <span>Mover Pin</span>
                </button>

                {/* Flechita Desplegable */}
                <button
                  onClick={() => setShowMenuMoverPin(!showMenuMoverPin)}
                  className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 border-t border-b border-r border-amber-500/30 rounded-r-xl text-xs font-bold transition cursor-pointer"
                  title="Opciones avanzadas de movimiento"
                >
                  <i className="fa-solid fa-chevron-down text-[10px]"></i>
                </button>

                {/* Menú Desplegable Flotante */}
                {showMenuMoverPin && (
                  <div className="absolute right-0 bottom-full mb-2 w-48 bg-slate-950 border border-amber-500/40 rounded-xl shadow-2xl p-1 z-50 animate-fade-in">
                    <button
                      onClick={() => {
                        setShowMenuMoverPin(false);
                        setIsModoMoverVarios(true);
                        if (selectedPuestoMap) {
                          setPuestosEnCola([selectedPuestoMap]);
                          showNotification(`✓ Puesto ${selectedPuestoMap.codigo_puesto} asignado como #1 en la cola`);
                        }
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/10 rounded-lg transition flex items-center gap-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-layer-group"></i>
                      <span>Mover Varios en Secuencia</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => setSelectedPuestoMap(null)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* INSTANCIA DEL MODAL DE TRANSFERENCIA */}
      {showModalTransferir && puestoTransferir && window.ModalTransferirEstacion && (
        <window.ModalTransferirEstacion
          key={`transfer-${puestoTransferir.id}-${puestoDestinoSeleccionado?.id || 'none'}`}
          puestoOrigen={puestoTransferir}
          puestosDisponibles={croquisPuestos.filter(p => p.id !== puestoTransferir.id)}
          puestoDestinoInicial={puestoDestinoSeleccionado}
          onClose={handleCancelarTransferencia}
          onPickInMap={() => {
            setShowModalTransferir(false);
            setIsPickingDestinoMap(true);
          }}
          onSuccess={async () => {
            handleCancelarTransferencia();
            if (loadAllData) await loadAllData(true);
          }}
          showToast={showNotification}
        />
      )}

      {/* INSTANCIA DE MODAL DETALLE DE PUESTO */}
      {puestoVerDetalle && window.ModalDetallePuesto && (
        <window.ModalDetallePuesto 
          puesto={puestoVerDetalle} 
          onClose={() => setPuestoVerDetalle(null)} 
          openHardware360={openHardware360}
          openUser360={openUser360}
          usuariosList={usuariosList}
          hardwareList={hardwareList}
          departamentosList={departamentosList}
          loadAllData={loadAllData}
        />
      )}

      {/* INSTANCIA DEL MODAL ISLADO DE EDICIÓN ESTILO VISIO (NUEVO) */}
      {showEditorEstructura && window.EditorEstructuraModal && (
        <window.EditorEstructuraModal
          svgContent={svgContent}
          onClose={() => {
            setShowEditorEstructura(false);
            if (loadAllData) loadAllData(true);
          }}
          showNotification={showNotification}
        />
      )}
    </div>
  );
}

window.CroquisTab = CroquisTab;
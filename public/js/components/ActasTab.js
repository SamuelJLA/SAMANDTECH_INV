const { useState, useEffect, useRef } = window.React;

// DICCIONARIO DE OPCIONES EN CASCADA (TIPO -> MARCA -> MODELOS)
const opcionesEquipos = {
  "PC": { 
    "DELL": ["OPTIPLEX 7060", "OPTIPLEX 3050","OPTIPLEX 3020", "OPTIPLEX 5060" , "OPTIPLEX 3040" , "OPTIPLEX 5040" , "OPTIPLEX 3060"], 
    "HP": ["PRODESK 400", "PRODESK 600", "ELITEDESK 800"], 
    "LENOVO": ["M710S", "M720S"],
    "GENERICO": ["GENERICO"] 
  },
  "MONITOR": { 
    "DELL": ["P2213F", "E2216H", "P2217", "2007FPb"], 
    "DAHUA": ["DHI-LM22-B200S", "DHI-LM24-A200", "DHI-LM22-L200", "DHI-LM22-A200" , "DHI-LM22-A200Y", "DHI-LM22-H200", "DHI-LM22-C200", "DHI-LM27-E331A" , "DHI-LM22-A200J"], 
    "LENOVO": ["L2230XWA", "SK-8825"], 
    "LOGAN": ["L-M24LB1H1V-D"],
    "VIEWSONIC": ["VS15451"],
    "GENERICO": ["GENERICO"]
  },
  "TECLADO": { 
    "LOGITECH": ["K120", "MK270"], 
    "DELL": ["KB216" , "KB212-B"], 
    "HP": ["USB BUSINESS"],
    "XTECH": ["XTK-160S"],
    "DELUX": ["KA190"],
    "GENERICO": ["GENERICO"] 
  },
  "MOUSE": { 
    "LOGITECH": ["M110S" , "M-U0026"], 
    "DELL": ["MS116"], 
    "UPRODUCTS": ["U-M01"],
    "IMEXX": ["GENERICO"],
    "GENERICO": ["GENERICO"]
  },
  "LAPTOP": { 
    "DELL": ["P98G"], 
    "LENOVO": ["IDEAPAD 3", "IDEAPAD 1" , "V15-IIL" , "LOQ 15IRX9" , "LEGION 5 15IRX10"], 
    "HP": ["ELITEBOOK 820" , "250R G9" , "VICTUS 15-FA2013DX" , "15-fa2013DX"], 
    "MSI": ["MS-16R8" , "CYBORG"], 
    "ASUS VIVOBOOK": ["F1504VAP-WH56"], 
    "ASUS NOTEBOOK": ["X1404ZA"], 
    "ACER NITRO V15": ["N23Q22"],
    "GENERICO": ["GENERICO"]
  },
  "HEADSET": { 
    "LOGITECH": ["H390"] 
  }
};

window.ActasTab = function ActasTab({ currentUser }) {
  const [subTab, setSubTab] = useState('generar'); // 'generar' | 'pendientes' | 'activas' | 'historico'
  const [actasLista, setActasLista] = useState([]);
  const [cargandoActas, setCargandoActas] = useState(false);
  const [actaSeleccionada, setActaSeleccionada] = useState(null);
  const [verDocumentoCompleto, setVerDocumentoCompleto] = useState(false);

  // VERIFICACIÓN ESTRICTA DE PERMISO SEGÚN EL EMISOR SELECCIONADO
  const esEmisorAutorizadoModal = (() => {
    if (!currentUser || !actaSeleccionada) return false;

    const usuarioLogueado = (
      currentUser.nombre_completo || 
      currentUser.nombre || 
      currentUser.username || 
      ''
    ).toLowerCase();

    const emisorActa = (
      actaSeleccionada.nombre_emisor || 
      ''
    ).toLowerCase();

    if (emisorActa.includes('samuel')) {
      return usuarioLogueado.includes('samuel');
    }

    if (emisorActa.includes('carlos')) {
      return usuarioLogueado.includes('carlos');
    }

    const rol = (currentUser.rol || '').toUpperCase();
    return rol === 'ADMIN' || rol === 'ADMINISTRADOR';
  })();

  // MODO DE REGISTRO: 'manual' | 'id_unico'
  const [modoIngreso, setModoIngreso] = useState('manual');
  const [idActivoBusqueda, setIdActivoBusqueda] = useState('');
  const [cargandoActivo, setCargandoActivo] = useState(false);

  // DATOS GENERALES
  const [formData, setFormData] = useState({
    nombre: '', 
    ci: 'V-', 
    depto: '', 
    cargo: '', 
    emisor: 'samuel'
  });

  // LISTA DINÁMICA DE EQUIPOS Y SIMCARDS
  const [equiposList, setEquiposList] = useState([
    { id: 1, tipo: 'LAPTOP', marca: 'LENOVO', marca_manual: '', modelo: 'IDEAPAD 3', serial: '', numero_tlf: '', iccid_serial: '' }
  ]);

  // ESTADOS PARA RECOGER FIRMAS EN EL MODAL
  const [firmaReceptorB64, setFirmaReceptorB64] = useState('');
  const [firmaEmisorB64, setFirmaEmisorB64] = useState('');

  const canvasModalEmisorRef = useRef(null);
  const canvasModalReceptorRef = useRef(null);

  // Formateo de Cédula (V-XX.XXX.XXX)
  const handleCIInput = (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 0) value = value.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    setFormData(prev => ({ ...prev, ci: "V-" + value }));
  };

  // AGREGAR OTRO EQUIPO O SIMCARD A LA LISTA (+)
  const handleAgregarEquipo = () => {
    setEquiposList([
      ...equiposList,
      { id: Date.now(), tipo: 'LAPTOP', marca: 'LENOVO', marca_manual: '', modelo: 'IDEAPAD 3', serial: '', numero_tlf: '', iccid_serial: '' }
    ]);
  };

  // ELIMINAR EQUIPO DE LA LISTA
  const handleEliminarEquipo = (id) => {
    if (equiposList.length === 1) return;
    setEquiposList(equiposList.filter(eq => eq.id !== id));
  };

  // ACTUALIZAR CAMPO DE UN EQUIPO ESPECÍFICO
  const handleUpdateEquipo = (id, field, value) => {
    setEquiposList(equiposList.map(eq => {
      if (eq.id === id) {
        return { ...eq, [field]: value };
      }
      return eq;
    }));
  };

  // BUSCAR Y CARGAR POR ID ÚNICO DE ACTIVO O LÍNEA
  const handleBuscarPorIDUnico = async () => {
    if (!idActivoBusqueda.trim()) return;
    setCargandoActivo(true);
    try {
      const res = await fetch(`/api/inventario/activo/${encodeURIComponent(idActivoBusqueda.trim())}`);
      
      if (res.status === 404) {
        alert(`No se encontró el activo "${idActivoBusqueda}" en el inventario.`);
        return;
      }

      if (res.ok) {
        const activo = await res.json();
        const rawTipo = (activo.tipo || '').toLowerCase();
        
        let tipoMapeado = 'LAPTOP';
        if (rawTipo.includes('línea') || rawTipo.includes('linea') || rawTipo.includes('sim')) {
          tipoMapeado = 'Simcard';
        } else if (rawTipo.includes('desktop') || rawTipo === 'pc') {
          tipoMapeado = 'PC';
        } else if (rawTipo.includes('laptop')) {
          tipoMapeado = 'LAPTOP';
        } else if (rawTipo.includes('monitor')) {
          tipoMapeado = 'MONITOR';
        } else if (rawTipo.includes('teclado')) {
          tipoMapeado = 'TECLADO';
        } else if (rawTipo.includes('mouse')) {
          tipoMapeado = 'MOUSE';
        } else if (rawTipo.includes('teléfono') || rawTipo.includes('telefono')) {
          tipoMapeado = 'TELÉFONO';
        } else if (rawTipo.includes('headset')) {
          tipoMapeado = 'HEADSET';
        } else if (rawTipo.includes('impresora')) {
          tipoMapeado = 'IMPRESORA';
        } else if (rawTipo.includes('morral')) {
          tipoMapeado = 'MORRAL';
        } else {
          tipoMapeado = 'Otros';
        }

        const marcaRaw = (activo.marca || '').toUpperCase();
        const tipoKey = Object.keys(opcionesEquipos).find(k => k.toLowerCase() === tipoMapeado.toLowerCase());
        const marcasCat = tipoKey ? Object.keys(opcionesEquipos[tipoKey]) : [];
        const esMarcaEstandar = marcasCat.includes(marcaRaw);

        const modelosCat = (tipoKey && esMarcaEstandar) ? opcionesEquipos[tipoKey][marcaRaw] : [];
        const modeloAsignado = (activo.modelo && modelosCat.includes(activo.modelo.toUpperCase())) ? activo.modelo.toUpperCase() : (modelosCat[0] || activo.modelo || '');

        const nuevoEq = {
          id: Date.now(),
          tipo: tipoMapeado,
          tipo_manual: tipoMapeado === 'Otros' ? (activo.tipo || '') : '',
          marca: esMarcaEstandar ? marcaRaw : 'OTRO',
          marca_manual: activo.marca || '',
          modelo: modeloAsignado,
          serial: tipoMapeado === 'Simcard' ? '' : (activo.serial || ''),
          numero_tlf: tipoMapeado === 'Simcard' ? (activo.serial || '') : '',
          iccid_serial: activo.iccid || ''
        };

        setEquiposList([nuevoEq]);
        setIdActivoBusqueda('');
      } else {
        alert("Error al consultar el servicio de inventario.");
      }
    } catch (err) {
      console.error("Error buscando activo:", err);
      alert("Error de conexión al buscar el activo.");
    } finally {
      setCargandoActivo(false);
    }
  };

  const [confirmarArchivar, setConfirmarArchivar] = useState(false);

  const handleMoverAHistorico = async () => {
    if (!actaSeleccionada) return;

    try {
      const res = await fetch(`/api/actas/${actaSeleccionada.id}/archivar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' }
      });

      if (res.ok) {
        setConfirmarArchivar(false);
        setActaSeleccionada(null);
        cargarActas(subTab);
      } else {
        alert("Error al mover el acta al histórico.");
      }
    } catch (err) {
      console.error("Error archivando acta:", err);
    }
  };

  const construirRedaccionEquipos = (lista) => {
    if (!lista || lista.length === 0) return { tipo_equipo: 'DISPOSITIVOS', detalles_tecnicos: '' };

    const obtenerTipoNombre = (eq) => {
      if (eq.tipo === 'Otros' && eq.tipo_manual && eq.tipo_manual.trim()) {
        return eq.tipo_manual.trim().toUpperCase();
      }
      return eq.tipo === 'Simcard' ? 'SIMCARD' : eq.tipo.toUpperCase();
    };

    const obtenerMarcaNombre = (eq) => {
      if (eq.marca === 'OTRO') return (eq.marca_manual || '').trim().toUpperCase();
      return (eq.marca || eq.marca_manual || '').trim().toUpperCase();
    };

    if (lista.length === 1) {
      const eq = lista[0];
      const tipoFinal = obtenerTipoNombre(eq);
      const marcaFinal = obtenerMarcaNombre(eq);

      if (eq.tipo === 'Simcard') {
        const partesSim = [];
        if (marcaFinal) partesSim.push(`del proveedor de servicios telefónicos ${marcaFinal}`);
        if (eq.numero_tlf) partesSim.push(`número de teléfono ${eq.numero_tlf.toUpperCase()}`);
        if (eq.iccid_serial) partesSim.push(`serial ${eq.iccid_serial.toUpperCase()}`);

        return {
          tipo_equipo: 'SIMCARD',
          detalles_tecnicos: partesSim.join('; ')
        };
      }

      const partes = [];
      if (marcaFinal) partes.push(`MARCA ${marcaFinal}`);
      if (eq.modelo) partes.push(`MODELO ${eq.modelo.toUpperCase()}`);
      if (eq.serial) partes.push(`SERIAL ${eq.serial.toUpperCase()}`);
      
      return {
        tipo_equipo: tipoFinal,
        detalles_tecnicos: partes.join('; ')
      };
    }

    const bloques = lista.map((eq, idx) => {
      const tipoFinal = obtenerTipoNombre(eq);
      const marcaFinal = obtenerMarcaNombre(eq);

      if (eq.tipo === 'Simcard') {
        const prov = marcaFinal ? `del proveedor de servicios telefónicos ${marcaFinal}` : '';
        const num = eq.numero_tlf ? `número de teléfono ${eq.numero_tlf.toUpperCase()}` : '';
        const sChip = eq.iccid_serial ? `serial ${eq.iccid_serial.toUpperCase()}` : '';

        const detSim = [prov, num, sChip].filter(Boolean).join('; ');

        if (idx === lista.length - 1 && lista.length > 1) {
          return `además de una ${tipoFinal}; ${detSim}`;
        }
        return `${tipoFinal}; ${detSim}`;
      }

      const m = eq.modelo ? `modelo ${eq.modelo.toUpperCase()}` : '';
      const s = eq.serial ? `Serial ${eq.serial.toUpperCase()}` : '';
      const marc = marcaFinal ? `marca ${marcaFinal}` : '';

      const det = [marc, m, s].filter(Boolean).join('; ');
      
      if (idx === lista.length - 1 && lista.length > 1) {
        return `además de un ${tipoFinal}; ${det}`;
      }
      return `${tipoFinal}; ${det}`;
    });

    return {
      tipo_equipo: 'DISPOSITIVOS Y EQUIPOS ELECTRÓNICOS',
      detalles_tecnicos: bloques.join('; ')
    };
  };

  const cargarActas = async (tipo) => {
    setCargandoActas(true);
    try {
      const res = await fetch(`/api/actas?tipo=${tipo}`);
      if (res.ok) {
        const data = await res.json();
        setActasLista(data);
      }
    } catch (err) {
      console.error("Error cargando actas:", err);
    } finally {
      setCargandoActas(false);
    }
  };

  useEffect(() => {
    if (subTab !== 'generar') {
      cargarActas(subTab);
    }
  }, [subTab]);

  const initCanvasLogic = (canvas, setFirmaState) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000000';

    let isDown = false;
    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const start = (e) => {
      e.preventDefault();
      isDown = true;
      ctx.beginPath();
      const pos = getPos(e);
      ctx.moveTo(pos.x, pos.y);
    };

    const move = (e) => {
      if (!isDown) return;
      e.preventDefault();
      const pos = getPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    };

    const stop = (e) => {
      if (isDown) {
        e.preventDefault();
        isDown = false;
        setFirmaState(canvas.toDataURL('image/png'));
      }
    };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    canvas.addEventListener('mouseup', stop);
    canvas.addEventListener('mouseleave', stop);

    canvas.addEventListener('touchstart', start);
    canvas.addEventListener('touchmove', move);
    canvas.addEventListener('touchend', stop);

    return () => {
      canvas.removeEventListener('mousedown', start);
      canvas.removeEventListener('mousemove', move);
      canvas.removeEventListener('mouseup', stop);
      canvas.removeEventListener('mouseleave', stop);
      canvas.removeEventListener('touchstart', start);
      canvas.removeEventListener('touchmove', move);
      canvas.removeEventListener('touchend', stop);
    };
  };

  useEffect(() => {
    if (actaSeleccionada && !verDocumentoCompleto && actaSeleccionada.estado !== 'ACTIVA') {
      let cleanupEmisor, cleanupReceptor;
      setTimeout(() => {
        if (canvasModalEmisorRef.current && esEmisorAutorizadoModal && !actaSeleccionada.firma_emisor_b64) {
          cleanupEmisor = initCanvasLogic(canvasModalEmisorRef.current, setFirmaEmisorB64);
        }
        if (canvasModalReceptorRef.current && !actaSeleccionada.firma_receptor_b64) {
          cleanupReceptor = initCanvasLogic(canvasModalReceptorRef.current, setFirmaReceptorB64);
        }
      }, 120);

      return () => {
        if (cleanupEmisor) cleanupEmisor();
        if (cleanupReceptor) cleanupReceptor();
      };
    }
  }, [actaSeleccionada, verDocumentoCompleto, esEmisorAutorizadoModal]);

  const limpiarCanvas = (ref, setFirmaState) => {
    if (ref.current) {
      const ctx = ref.current.getContext('2d');
      ctx.clearRect(0, 0, ref.current.width, ref.current.height);
      setFirmaState('');
    }
  };

  const handleSubmitGuardar = async (e) => {
    e.preventDefault();
    const { tipo_equipo, detalles_tecnicos } = construirRedaccionEquipos(equiposList);

    try {
      const res = await fetch('/api/actas/crear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          tipo_equipo,
          detalles_tecnicos,
          equipos_json: JSON.stringify(equiposList),
          firma_receptor_b64: null,
          firma_emisor_b64: null,
          creado_por: currentUser?.nombre_completo || currentUser?.nombre || 'IT'
        })
      });

      const data = await res.json();
      if (res.ok) {
        setFormData({ nombre: '', ci: 'V-', depto: '', cargo: '', emisor: 'samuel' });
        setEquiposList([{ id: Date.now(), tipo: 'LAPTOP', marca: 'LENOVO', marca_manual: '', modelo: 'IDEAPAD 3', serial: '', numero_tlf: '', iccid_serial: '' }]);
        setSubTab('pendientes');
      } else {
        alert("Error al crear el acta: " + data.error);
      }
    } catch (err) {
      console.error("Error guardando acta:", err);
      alert("Error de conexión al guardar el acta.");
    }
  };

  const handleGuardarFirmasModal = async () => {
    if (!actaSeleccionada) return;

    try {
      const res = await fetch(`/api/actas/${actaSeleccionada.id}/firmar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firma_emisor_b64: firmaEmisorB64 || actaSeleccionada.firma_emisor_b64,
          firma_receptor_b64: firmaReceptorB64 || actaSeleccionada.firma_receptor_b64,
          fecha_firmado: new Date().toISOString()
        })
      });

      if (res.ok) {
        setActaSeleccionada(null);
        setVerDocumentoCompleto(false);
        setFirmaEmisorB64('');
        setFirmaReceptorB64('');
        cargarActas(subTab);
      } else {
        alert("Error actualizando firmas");
      }
    } catch (err) {
      console.error("Error actualizando firmas:", err);
    }
  };

  const renderBadgeEstado = (acta) => {
    if (!acta) return null;

    const esArchivada = typeof acta === 'object' ? (Boolean(acta.archivado) || acta.estado === 'HISTORICO' || acta.estado === 'ARCHIVADO') : (acta === 'HISTORICO' || acta === 'ARCHIVADO');
    const estado = typeof acta === 'object' ? acta.estado : acta;

    if (esArchivada) {
      return (
        <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-400 border border-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5">
          <i className="fa-solid fa-box-archive text-[10px]"></i>
          <span>Archivo Muerto</span>
        </span>
      );
    }

    switch (estado) {
      case 'PENDIENTE_AMBAS':
        return <span className="px-2.5 py-1 rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/30 text-[11px] font-bold">Pendiente por Ambas Firmas</span>;
      case 'PENDIENTE_TECNOLOGIA':
        return <span className="px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[11px] font-bold">Pendiente por Tecnología</span>;
      case 'PENDIENTE_RECEPTOR':
        return <span className="px-2.5 py-1 rounded-md bg-sky-500/10 text-sky-400 border border-sky-500/30 text-[11px] font-bold">Pendiente por Usuario</span>;
      case 'ACTIVA':
        return <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold">Activa (Firmada)</span>;
      default:
        return <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-400 text-[11px] font-bold">{estado}</span>;
    }
  };

  const getGramaticaEquipo = (tipoEquipo) => {
    const t = (tipoEquipo || '').toLowerCase();
    if (t.includes('laptop') || t.includes('simcard') || t.includes('impresora')) {
      return { conector: 'de una', articulo: 'la' };
    }
    return { conector: 'de un', articulo: 'el' };
  };

  const obtenerFechaActa = (acta) => {
    const rawDate = acta?.fecha_firmado || acta?.updated_at || acta?.fecha_creacion || new Date();
    const d = new Date(rawDate);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleImprimirDocumento = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <style>{`
        @page {
          size: letter portrait;
          margin: 0;
        }
        @media print {
          html, body {
            width: 216mm;
            height: 279mm;
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden;
          }
          #seccion-impresion-acta, #seccion-impresion-acta * {
            visibility: visible;
          }
          #seccion-impresion-acta {
            position: absolute;
            left: 0;
            top: 0;
            width: 21.6cm !important;
            min-height: 27.9cm !important;
            padding-top: 1.2cm !important;
            padding-bottom: 1.2cm !important;
            padding-left: 3cm !important;
            padding-right: 2.34cm !important;
            box-sizing: border-box !important;
            background: white !important;
            color: black !important;
          }
          .no-imprimir {
            display: none !important;
          }
        }
      `}</style>

      {/* HEADER PRINCIPAL Y SUBMENÚ */}
      <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <i className="fa-solid fa-file-signature text-emerald-400"></i>
            <span>Gestión de Actas de Entrega IT</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Módulo oficial de resguardo, firmas digitales y control de stock asignado
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 self-start md:self-auto">
          <button
            onClick={() => setSubTab('generar')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              subTab === 'generar'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-plus-circle"></i>
            <span>Generar Acta</span>
          </button>

          <button
            onClick={() => setSubTab('pendientes')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              subTab === 'pendientes'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-clock-rotate-left"></i>
            <span>Pendientes</span>
          </button>

          <button
            onClick={() => setSubTab('activas')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              subTab === 'activas'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-folder-check"></i>
            <span>Activas</span>
          </button>

          <button
            onClick={() => setSubTab('historico')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              subTab === 'historico'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-archive"></i>
            <span>Histórico</span>
          </button>
        </div>
      </div>

      {/* VISTA 1: FORMULARIO */}
      {subTab === 'generar' && (
        <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <i className="fa-solid fa-laptop-medical text-emerald-400"></i>
                <span>Datos del Colaborador y Equipos</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Elige si deseas registrar de forma manual o cargando por ID Único</p>
            </div>

            <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setModoIngreso('manual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  modoIngreso === 'manual'
                    ? 'bg-emerald-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <i className="fa-solid fa-pen-to-square"></i>
                <span>Ingreso Manual</span>
              </button>

              <button
                type="button"
                onClick={() => setModoIngreso('id_unico')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  modoIngreso === 'id_unico'
                    ? 'bg-emerald-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <i className="fa-solid fa-barcode"></i>
                <span>Por ID Único</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmitGuardar} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Nombre Completo del Colaborador</label>
                <input
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={e => setFormData({ ...formData, nombre: e.target.value.toUpperCase() })}
                  placeholder="EJ: PEDRO PÉREZ"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Cédula de Identidad</label>
                <input
                  type="text"
                  required
                  value={formData.ci}
                  onChange={handleCIInput}
                  placeholder="V-12.345.678"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Departamento</label>
                <input
                  type="text"
                  required
                  value={formData.depto}
                  onChange={e => setFormData({ ...formData, depto: e.target.value.toUpperCase() })}
                  placeholder="EJ: TECNOLOGÍA"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Cargo</label>
                <input
                  type="text"
                  required
                  value={formData.cargo}
                  onChange={e => setFormData({ ...formData, cargo: e.target.value.toUpperCase() })}
                  placeholder="EJ: ANALISTA DE SISTEMAS"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                />
              </div>
            </div>

            {modoIngreso === 'id_unico' && (
              <div className="bg-slate-950 p-4 rounded-xl border border-emerald-500/30 space-y-2">
                <label className="block text-xs font-bold text-emerald-400">
                  <i className="fa-solid fa-magnifying-glass me-1.5"></i>
                  Buscar por ID Único de Activo
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={idActivoBusqueda}
                    onChange={e => setIdActivoBusqueda(e.target.value.toUpperCase())}
                    placeholder="EJ: ACT-1024 / INV-LN-0073"
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleBuscarPorIDUnico}
                    disabled={cargandoActivo}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                  >
                    {cargandoActivo ? <i className="fa-solid fa-spinner animate-spin"></i> : <i className="fa-solid fa-download"></i>}
                    <span>Cargar Datos</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 italic">
                  * El ID Único autocompleta los campos del activo sin incluir la etiqueta "ID" en la redacción legal.
                </p>
              </div>
            )}

            {/* SECCIÓN DINÁMICA DE EQUIPOS Y SIMCARDS CON CASCADA */}
            <div className="pt-3 border-t border-slate-800/80 space-y-4">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <i className="fa-solid fa-boxes-stacked text-emerald-400"></i>
                  <span>Equipos o Activos a Entregar ({equiposList.length})</span>
                </label>

                <button
                  type="button"
                  onClick={handleAgregarEquipo}
                  className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-plus"></i>
                  <span>Agregar otro equipo</span>
                </button>
              </div>

              {equiposList.map((eq, index) => {
                const tipoSeleccionadoKey = Object.keys(opcionesEquipos).find(
                  k => k.toLowerCase() === (eq.tipo || '').toLowerCase()
                );
                const marcasDisponibles = tipoSeleccionadoKey ? Object.keys(opcionesEquipos[tipoSeleccionadoKey]) : [];
                const modelosDisponibles = (tipoSeleccionadoKey && eq.marca && opcionesEquipos[tipoSeleccionadoKey][eq.marca]) 
                  ? opcionesEquipos[tipoSeleccionadoKey][eq.marca] 
                  : [];

                return (
                  <div key={eq.id} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 relative group">
                    <div className="flex justify-between items-center border-b border-slate-800/60 pb-2">
                      <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                        Equipo #{index + 1}
                      </span>
                      {equiposList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleEliminarEquipo(eq.id)}
                          className="text-rose-400 hover:text-rose-300 text-xs font-bold transition flex items-center gap-1"
                        >
                          <i className="fa-solid fa-trash-can"></i>
                          <span>Quitar</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* TIPO DE DISPOSITIVO */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">Tipo de Dispositivo</label>
                        <select
                          value={eq.tipo}
                          onChange={e => {
                            const nuevoTipo = e.target.value;
                            const keyTipo = Object.keys(opcionesEquipos).find(k => k.toLowerCase() === nuevoTipo.toLowerCase());
                            const primeraMarca = keyTipo ? Object.keys(opcionesEquipos[keyTipo])[0] : '';
                            const primerModelo = (keyTipo && primeraMarca) ? opcionesEquipos[keyTipo][primeraMarca][0] : '';
                            
                            setEquiposList(equiposList.map(item => {
                              if (item.id === eq.id) {
                                return { ...item, tipo: nuevoTipo, marca: primeraMarca, marca_manual: '', modelo: primerModelo };
                              }
                              return item;
                            }));
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                        >
                          {Object.keys(opcionesEquipos).map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                          <option value="Simcard">Simcard / Línea</option>
                          <option value="Otros">Otros</option>
                        </select>

                        {eq.tipo === 'Otros' && (
                          <input
                            type="text"
                            value={eq.tipo_manual || ''}
                            onChange={e => handleUpdateEquipo(eq.id, 'tipo_manual', e.target.value.toUpperCase())}
                            placeholder="ESPECIFIQUE EL TIPO"
                            className="w-full bg-slate-900 border border-emerald-500/50 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase mt-2"
                          />
                        )}
                      </div>

                      {/* MARCA EN CASCADA */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          {eq.tipo === 'Simcard' ? 'Proveedor de Servicios' : 'Marca'}
                        </label>
                        {marcasDisponibles.length > 0 ? (
                          <select
                            value={eq.marca}
                            onChange={e => {
                              const nuevaMarca = e.target.value;
                              const modelosDeMarca = tipoSeleccionadoKey ? opcionesEquipos[tipoSeleccionadoKey][nuevaMarca] : [];
                              
                              setEquiposList(equiposList.map(item => {
                                if (item.id === eq.id) {
                                  return { ...item, marca: nuevaMarca, modelo: modelosDeMarca ? modelosDeMarca[0] : '' };
                                }
                                return item;
                              }));
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                          >
                            {marcasDisponibles.map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                            <option value="OTRO">OTRA MARCA...</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={eq.marca_manual || ''}
                            onChange={e => handleUpdateEquipo(eq.id, 'marca_manual', e.target.value.toUpperCase())}
                            placeholder="ESPECIFIQUE LA MARCA"
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                          />
                        )}

                        {eq.marca === 'OTRO' && (
                          <input
                            type="text"
                            value={eq.marca_manual || ''}
                            onChange={e => handleUpdateEquipo(eq.id, 'marca_manual', e.target.value.toUpperCase())}
                            placeholder="ESPECIFIQUE LA MARCA"
                            className="w-full bg-slate-900 border border-emerald-500/50 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase mt-2"
                          />
                        )}
                      </div>

                      {/* MODELO EN CASCADA */}
                      {eq.tipo !== 'Simcard' && eq.tipo !== 'Morral' && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 mb-1">Modelo</label>
                          {modelosDisponibles.length > 0 ? (
                            <select
                              value={eq.modelo}
                              onChange={e => handleUpdateEquipo(eq.id, 'modelo', e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                            >
                              {modelosDisponibles.map(mod => (
                                <option key={mod} value={mod}>{mod}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={eq.modelo || ''}
                              onChange={e => handleUpdateEquipo(eq.id, 'modelo', e.target.value.toUpperCase())}
                              placeholder="EJ: MODELO ESPECÍFICO"
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                            />
                          )}
                        </div>
                      )}

                      {/* CAMPOS ESPECÍFICOS SEGÚN TIPO */}
                      {eq.tipo === 'Simcard' ? (
                        <>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-400 mb-1">Número de Teléfono</label>
                            <input
                              type="text"
                              value={eq.numero_tlf || ''}
                              onChange={e => handleUpdateEquipo(eq.id, 'numero_tlf', e.target.value.toUpperCase())}
                              placeholder="EJ: 0414-93433582"
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-400 mb-1">Serial del Chip (ICCID)</label>
                            <input
                              type="text"
                              value={eq.iccid_serial || ''}
                              onChange={e => handleUpdateEquipo(eq.id, 'iccid_serial', e.target.value.toUpperCase())}
                              placeholder="EJ: 89580210000..."
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                            />
                          </div>
                        </>
                      ) : (
                        eq.tipo !== 'Morral' && (
                          <div>
                            <label className="block text-[11px] font-bold text-slate-400 mb-1">Serial del Equipo</label>
                            <input
                              type="text"
                              value={eq.serial || ''}
                              onChange={e => handleUpdateEquipo(eq.id, 'serial', e.target.value.toUpperCase())}
                              placeholder="EJ: MXL90945C8"
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 outline-none uppercase"
                            />
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Emitido por:</label>
              <select
                value={formData.emisor}
                onChange={e => setFormData({ ...formData, emisor: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none"
              >
                <option value="samuel">Samuel López (Especialista IT)</option>
                <option value="carlos">Carlos Hernández (Gerente Tecnologia)</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm rounded-xl transition shadow-lg shadow-emerald-500/20 mt-6 flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-paper-plane"></i>
              <span>Crear Nota de Entrega ({equiposList.length} Activo{equiposList.length > 1 ? 's' : ''})</span>
            </button>
          </form>
        </div>
      )}

      {/* VISTAS DE BANDEJAS */}
      {subTab !== 'generar' && (
        <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
              {subTab === 'pendientes' && 'Actas Pendientes por Firma'}
              {subTab === 'activas' && 'Actas Activas (Firmadas)'}
              {subTab === 'historico' && 'Archivo Muerto de Actas'}
            </h3>
            <span className="text-xs font-mono text-slate-400 bg-slate-950 px-3 py-1 rounded-lg border border-slate-800">
              Total: {actasLista.length}
            </span>
          </div>

          {cargandoActas ? (
            <div className="p-8 text-center text-xs text-emerald-400">
              <i className="fa-solid fa-spinner animate-spin text-lg me-2"></i> Cargando actas...
            </div>
          ) : actasLista.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 italic border border-dashed border-slate-800 rounded-xl">
              No hay actas registradas en esta sección.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="p-3">Código</th>
                    <th className="p-3">Nombre del Documento / Colaborador</th>
                    <th className="p-3">Equipo(s)</th>
                    <th className="p-3">Emisor IT</th>
                    <th className="p-3">Estado de Firma</th>
                    <th className="p-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {actasLista.map(acta => (
                    <tr key={acta.id} className="hover:bg-slate-800/40 transition">
                      <td className="p-3 font-mono font-bold text-emerald-400">{acta.codigo_acta}</td>
                      <td className="p-3 font-bold text-slate-100">
                        {acta.nombre_receptor}
                        <span className="block text-[10px] text-slate-500 font-normal">{acta.depto_receptor} - {acta.cargo_receptor}</span>
                      </td>
                      <td className="p-3 truncate max-w-xs">{acta.tipo_equipo}</td>
                      <td className="p-3 text-slate-400">{acta.nombre_emisor}</td>
                      <td className="p-3">{renderBadgeEstado(acta)}</td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            setActaSeleccionada(acta);
                            setVerDocumentoCompleto(false);
                            setFirmaEmisorB64(acta.firma_emisor_b64 || '');
                            setFirmaReceptorB64(acta.firma_receptor_b64 || '');
                          }}
                          className={`px-3 py-1.5 border rounded-lg font-bold transition flex items-center gap-1.5 mx-auto ${
                            acta.estado === 'ACTIVA'
                              ? 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border-sky-500/30'
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          }`}
                        >
                          <i className={`fa-solid ${acta.estado === 'ACTIVA' ? 'fa-file-lines' : 'fa-signature'}`}></i>
                          <span>{acta.estado === 'ACTIVA' ? 'Ver Acta' : 'Recoger Firmas'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: RESUMEN Y RECOLECCIÓN DE FIRMAS */}
      {actaSeleccionada && !verDocumentoCompleto && (
        <div className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[95vh] overflow-y-auto animate-fade-in shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <i className="fa-solid fa-file-contract text-emerald-400"></i>
                    <span>Acta: {actaSeleccionada.codigo_acta}</span>
                  </h3>
                  
                  <button
                    type="button"
                    onClick={() => setVerDocumentoCompleto(true)}
                    className="p-1.5 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30 hover:bg-sky-500/30 transition flex items-center gap-1 text-xs font-bold"
                    title="Ver hoja completa"
                  >
                    <i className="fa-solid fa-file-lines text-sm"></i>
                    <span className="hidden sm:inline">Ver Hoja</span>
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Colaborador: <strong className="text-slate-200">{actaSeleccionada.nombre_receptor}</strong> ({actaSeleccionada.ci_receptor})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmarArchivar(true)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition text-sm"
                  title="Mover acta al histórico"
                >
                  <i className="fa-solid fa-trash-can"></i>
                </button>
                <button onClick={() => setActaSeleccionada(null)} className="text-slate-400 hover:text-slate-200 text-xl font-bold px-1">&times;</button>
              </div>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-xs space-y-1.5">
              <p><strong className="text-slate-400">Equipo(s):</strong> <span className="text-slate-200 font-bold">{actaSeleccionada.tipo_equipo}</span></p>
              <p><strong className="text-slate-400">Especificaciones:</strong> <span className="text-slate-300">{actaSeleccionada.detalles_tecnicos}</span></p>
              <p><strong className="text-slate-400">Emisor responsable:</strong> <span className="text-slate-300">{actaSeleccionada.nombre_emisor} ({actaSeleccionada.cargo_emisor})</span></p>
              <div className="pt-1">{renderBadgeEstado(actaSeleccionada)}</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block flex items-center justify-between">
                  <span>1. Firma Tecnología (IT)</span>
                  {!esEmisorAutorizadoModal && !actaSeleccionada.firma_emisor_b64 && actaSeleccionada.estado !== 'ACTIVA' && (
                    <span className="text-[10px] text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                      🔒 Exclusivo de {actaSeleccionada.nombre_emisor}
                    </span>
                  )}
                </label>

                {actaSeleccionada.firma_emisor_b64 ? (
                  <div className="bg-white p-2 rounded-xl border border-slate-700 flex justify-center items-center">
                    <img src={actaSeleccionada.firma_emisor_b64} alt="Firma Emisor" className="h-28 object-contain" />
                  </div>
                ) : esEmisorAutorizadoModal ? (
                  <div className="bg-white rounded-xl overflow-hidden border-2 border-dashed border-emerald-500/40 p-1">
                    <canvas ref={canvasModalEmisorRef} width={280} height={110} className="w-full h-28 cursor-crosshair touch-none" />
                    <button 
                      type="button" 
                      onClick={() => limpiarCanvas(canvasModalEmisorRef, setFirmaEmisorB64)} 
                      className="text-[10px] text-slate-500 hover:text-slate-800 block text-center w-full mt-1"
                    >
                      Limpiar Firma IT
                    </button>
                  </div>
                ) : (
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 text-center text-slate-400 text-xs h-28 flex flex-col items-center justify-center gap-1 italic">
                    <i className="fa-solid fa-lock text-rose-400 text-base mb-1"></i>
                    <span>Firma bloqueada. Esta acta fue emitida por <strong>{actaSeleccionada.nombre_emisor}</strong>.</span>
                    <span className="text-[10px] text-slate-500">Solo ese usuario tiene la autorización para estampar la firma.</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 block">2. Firma Colaborador (Receptor)</label>
                {actaSeleccionada.firma_receptor_b64 ? (
                  <div className="bg-white p-2 rounded-xl border border-slate-700 flex justify-center items-center">
                    <img src={actaSeleccionada.firma_receptor_b64} alt="Firma Receptor" className="h-28 object-contain" />
                  </div>
                ) : (
                  <div className="bg-white rounded-xl overflow-hidden border-2 border-dashed border-emerald-500/40 p-1">
                    <canvas ref={canvasModalReceptorRef} width={280} height={110} className="w-full h-28 cursor-crosshair touch-none" />
                    <button type="button" onClick={() => limpiarCanvas(canvasModalReceptorRef, setFirmaReceptorB64)} className="text-[10px] text-slate-500 hover:text-slate-800 block text-center w-full mt-1">Limpiar Firma Usuario</button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-slate-800">
              {actaSeleccionada.estado === 'ACTIVA' ? (
                <button
                  type="button"
                  onClick={() => setActaSeleccionada(null)}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition"
                >
                  Cerrar
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActaSeleccionada(null)}
                    className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    onClick={handleGuardarFirmasModal}
                    className="w-1/2 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5"
                  >
                    <i className="fa-solid fa-floppy-disk"></i>
                    <span>Guardar Firmas</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: HOJA IMPRESA COMPLETA */}
      {actaSeleccionada && verDocumentoCompleto && (
        <div className="fixed inset-0 z-[250] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full p-4 sm:p-6 space-y-4 max-h-[98vh] overflow-y-auto animate-fade-in shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3 no-imprimir">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setVerDocumentoCompleto(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-arrow-left"></i>
                  <span>Volver a Resumen</span>
                </button>
                <h3 className="text-sm font-bold text-slate-100 hidden sm:block">
                  Documento Oficial #{actaSeleccionada.codigo_acta}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleImprimirDocumento}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs transition flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  <i className="fa-solid fa-print text-sm"></i>
                  <span>Imprimir / Descargar PDF</span>
                </button>

                <button onClick={() => { setActaSeleccionada(null); setVerDocumentoCompleto(false); }} className="text-slate-400 hover:text-slate-200 text-xl font-bold px-2">&times;</button>
              </div>
            </div>

            <div
              id="seccion-impresion-acta"
              className="bg-white text-slate-900 shadow-2xl text-justify flex flex-col justify-between"
              style={{
                fontFamily: '"Bookman Old Style", Bookman, "URW Bookman L", Georgia, serif',
                fontVariantNumeric: 'lining-nums',
                fontFeatureSettings: '"lnum" 1',
                width: '21.6cm',
                minHeight: '27.9cm',
                paddingTop: '1.2cm',
                paddingBottom: '1.2cm',
                paddingLeft: '3cm',
                paddingRight: '2.34cm',
                margin: '0 auto',
                boxSizing: 'border-box'
              }}
            >
              <div className="space-y-6">
                <div className="border-b-2 border-slate-900 pb-2 flex justify-between items-end min-h-[45px]">
                  <span className="font-sans font-bold text-sm text-slate-900">Formato</span>
                  <div className="flex items-center justify-end">
                    <img 
                      src="/assets/img/logo-micagroup.png" 
                      alt="MICAGROUP" 
                      style={{ width: '130px', height: 'auto', maxHeight: '50px' }}
                      className="object-contain block"
                    />
                  </div>
                </div>

                <div className="text-center pt-2">
                  <h2 className="font-bold text-xs sm:text-sm uppercase tracking-tight text-slate-950 leading-relaxed max-w-2xl mx-auto underline decoration-slate-950 underline-offset-2">
                    ACTA DE ENTREGA Y DECLARACIÓN JURADA DE DISPOSITIVO MÓVIL O ELECTRÓNICOS EN LA ENTIDAD LABORAL CORPORACIÓN MICAGROUP ENTERTAINMENT, C.A.
                  </h2>
                </div>

                {(() => {
                  const gram = getGramaticaEquipo(actaSeleccionada.tipo_equipo);
                  return (
                    <p 
                      className="text-slate-900 leading-[2.3] tracking-tight"
                      style={{ fontSize: '11pt' }}
                    >
                      Yo, <span className="font-bold uppercase">{actaSeleccionada.nombre_emisor}</span>; titular de cédula de identidad N° <span className="font-bold">{actaSeleccionada.ci_emisor}</span>; adscrito al departamento <span className="font-bold uppercase">TECNOLOGÍA</span>; con el cargo <span className="font-bold uppercase">{actaSeleccionada.cargo_emisor}</span>; hago entrega {gram.conector} <span className="font-bold uppercase">{actaSeleccionada.tipo_equipo}</span>; <span className="font-bold uppercase">{actaSeleccionada.detalles_tecnicos}</span>; al colaborador <span className="font-bold uppercase">{actaSeleccionada.nombre_receptor}</span>; titular de la cédula de identidad N° <span className="font-bold">{actaSeleccionada.ci_receptor}</span>; adscrito al departamento <span className="font-bold uppercase">{actaSeleccionada.depto_receptor}</span>; con el cargo de <span className="font-bold uppercase">{actaSeleccionada.cargo_receptor}</span>; donde de manera expresa y formalmente reconoce y concuerda que recibe {gram.articulo} <span className="font-bold uppercase">{actaSeleccionada.tipo_equipo}</span> otorgado por la empresa <span className="font-bold uppercase">CORPORACIÓN MICAGROUP ENTERTAINMENT, C.A.</span>; inscrita en el registro de Información Fiscal (RIF) bajo el Nª J-50358567-6; el cual queda bajo su responsabilidad, el buen uso y cuidado, ya que el mismo se encuentra <span className="font-bold">autorizado para ser utilizado</span> dentro del horario laboral pactado entre las partes, <span className="font-bold">así como fuera de las instalaciones</span> de la empresa, a fin de llevar a cabo el cumplimiento de actividades por el cual fue contratado. Y yo <span className="font-bold uppercase">{actaSeleccionada.nombre_receptor}</span>; identificado <span>ut supra</span>, DECLARO BAJO FE DE JURAMENTO de manera consciente, inequívoca, expresa, libre y formalmente mi consentimiento en todas y cada una de sus partes la política de la entidad laboral <span className="font-bold uppercase">CORPORACIÓN MICAGROUP ENTERTAINMENT, C.A. RIF Nª J-50358567-6</span>; sobre el uso de dispositivos móviles y equipos electrónicos de cualquier tipo, creado o por crearse, en el horario de trabajo pactado.
                    </p>
                  );
                })()}

                <div className="pt-24 grid grid-cols-2 gap-8 text-center">
                  <div className="flex flex-col items-center justify-end relative">
                    {actaSeleccionada.firma_emisor_b64 ? (
                      <img
                        src={actaSeleccionada.firma_emisor_b64}
                        alt="Firma Emisor"
                        className="h-20 object-contain absolute -top-16 z-10"
                      />
                    ) : (
                      <div className="h-10 flex items-center justify-center text-[10px] text-slate-400 italic absolute -top-8">
                        [PENDIENTE FIRMA IT]
                      </div>
                    )}
                    <p className="font-mono text-slate-900 mb-1 tracking-tighter font-bold">
                      ________________________________
                    </p>
                    <p className="font-bold text-slate-900" style={{ fontSize: '11pt' }}>
                      C.I. Nº {actaSeleccionada.ci_emisor}
                    </p>
                    <p className="font-bold text-slate-900 uppercase mt-0.5 tracking-wide" style={{ fontSize: '11pt' }}>
                      ENTREGA EL TRABAJADOR
                    </p>
                  </div>

                  <div className="flex flex-col items-center justify-end relative">
                    {actaSeleccionada.firma_receptor_b64 ? (
                      <img
                        src={actaSeleccionada.firma_receptor_b64}
                        alt="Firma Receptor"
                        className="h-20 object-contain absolute -top-16 z-10"
                      />
                    ) : (
                      <div className="h-10 flex items-center justify-center text-[10px] text-slate-400 italic absolute -top-8">
                        [PENDIENTE FIRMA RECEPTOR]
                      </div>
                    )}
                    <p className="font-mono text-slate-900 mb-1 tracking-tighter font-bold">
                      ________________________________
                    </p>
                    <p className="font-bold text-slate-900" style={{ fontSize: '11pt' }}>
                      C.I. Nº {actaSeleccionada.ci_receptor}
                    </p>
                    <p className="font-bold text-slate-900 uppercase mt-0.5 tracking-wide" style={{ fontSize: '11pt' }}>
                      RECIBE EL TRABAJADOR
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-6">
                <div className="border-t-2 border-slate-900 pt-1 flex justify-between items-center text-[10.5px] font-sans text-slate-900">
                  <div className="w-[45%] text-left font-bold whitespace-nowrap">
                    Código de Documento: <span className="font-mono font-normal tracking-tighter">{actaSeleccionada.codigo_acta}</span>
                  </div>
                  <div className="w-[30%] text-center font-bold">
                    {obtenerFechaActa(actaSeleccionada)}
                  </div>
                  <div className="w-[25%] text-right font-bold">
                    pág. 1
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmarArchivar && actaSeleccionada && (
        <div className="fixed inset-0 z-[300] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl animate-fade-in">
            <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-full flex items-center justify-center mx-auto text-xl">
              <i className="fa-solid fa-box-archive"></i>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-100">¿Mover acta al histórico?</h4>
              <p className="text-xs text-slate-400 mt-1">
                El acta <strong className="text-slate-200">{actaSeleccionada.codigo_acta}</strong> pasará al archivo muerto y dejará de mostrarse en la bandeja activa/pendiente.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmarArchivar(false)}
                className="w-1/2 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleMoverAHistorico}
                className="w-1/2 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-rose-500/20"
              >
                Sí, Mover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
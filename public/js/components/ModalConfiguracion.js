const { useState, useEffect } = window.React;

function ModalConfiguracion({ onClose, currentUser, setCurrentUser, empresaConfig, setEmpresaConfig, pedirConfirmacion, showToast }) {
  const [activeTabConfig, setActiveTabConfig] = useState('seguridad');

  // Bitácora de Inventario
  const [logsInventario, setLogsInventario] = useState([]);
  const [isLoadingLogsInv, setIsLoadingLogsInv] = useState(false);

  // Cuentas y Roles
  const [cuentasList, setCuentasList] = useState([]);
  const [rolesList, setRolesList] = useState([]);
  const [departamentosList, setDepartamentosList] = useState([]);
  const [isLoadingCuentas, setIsLoadingCuentas] = useState(false);
  
  // SUB-MODAL 1: CREAR / EDITAR CUENTA
  const [showModalCuenta, setShowModalCuenta] = useState(false);
  const [editingCuenta, setEditingCuenta] = useState(null);
  const [formDataCuenta, setFormDataCuenta] = useState({
    nombre_completo: '',
    email_corporativo: '',
    username: '',
    password: '',
    rol: 'TEC'
  });

  // SUB-MODAL 2: MATRIZ DE PERMISOS RBAC + MULTI-SCOPE
  const [userPermisosTarget, setUserPermisosTarget] = useState(null);
  const [grupoSeleccionadoId, setGrupoSeleccionadoId] = useState('');
  
  // SCOPE DE DEPARTAMENTOS MULTI-SELECCIÓN
  const [deptoScopeIds, setDeptoScopeIds] = useState([]);
  const [esScopeTodos, setEsScopeTodos] = useState(true);

  // GESTIÓN DE PLANTILLAS (NUEVA / EDITAR)
  const [showModalCrearGrupo, setShowModalCrearGrupo] = useState(false);
  const [showModalEditarGrupo, setShowModalEditarGrupo] = useState(false);
  const [nombreNuevoGrupo, setNombreNuevoGrupo] = useState('');
  const [nombreEditarGrupo, setNombreEditarGrupo] = useState('');
  
  const [matrizSwitches, setMatrizSwitches] = useState({
    dashboard: { ver: true },
    hardware: { ver: true, crear: false, editar: false, eliminar: false },
    consumibles: { ver: false, crear: false, editar: false, eliminar: false },
    croquis: { ver: true, editar_puestos: false },
    usuarios: { ver: true, crear: false, editar: false }
  });

  const fetchJson = async (url) => {
    const userStr = localStorage.getItem('itam_user');
    const user = userStr ? JSON.parse(userStr) : null;
    const headers = {};
    if (user && user.username) headers['x-user-name'] = user.username;
    if (user && user.rol) headers['x-user-rol'] = user.rol;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Error ${res.status} al cargar ${url}`);
    return await res.json();
  };

  const fetchLogsInventario = async () => {
    setIsLoadingLogsInv(true);
    try {
      const res = await fetchJson('/api/logs/inventario?page=1&limit=20');
      setLogsInventario(res.logs || []);
    } catch (err) {
      if (showToast) showToast('Error', 'No se pudo obtener la bitácora', 'error');
    } finally {
      setIsLoadingLogsInv(false);
    }
  };

  const loadCuentasYRoles = async () => {
    setIsLoadingCuentas(true);
    try {
      const [usersData, rolesData, dptosData] = await Promise.all([
        fetchJson('/api/auth/users'),
        fetchJson('/api/auth/roles'),
        fetchJson('/api/departamentos')
      ]);
      setCuentasList(usersData);
      setRolesList(rolesData);
      setDepartamentosList(dptosData);
    } catch (err) {
      if (showToast) showToast('Error cargando cuentas', err.message, 'error');
    } finally {
      setIsLoadingCuentas(false);
    }
  };

  useEffect(() => {
    if (activeTabConfig === 'logs_inv') fetchLogsInventario();
    else if (activeTabConfig === 'cuentas') loadCuentasYRoles();
  }, [activeTabConfig]);

  const handleOpenPermisos = (cuenta) => {
    setUserPermisosTarget(cuenta);
    setGrupoSeleccionadoId(cuenta.grupo_id || '');

    if (cuenta.departamentos_scope && Array.isArray(cuenta.departamentos_scope) && cuenta.departamentos_scope.length > 0) {
      setDeptoScopeIds(cuenta.departamentos_scope.map(Number));
      setEsScopeTodos(false);
    } else if (cuenta.departamento_id) {
      setDeptoScopeIds([Number(cuenta.departamento_id)]);
      setEsScopeTodos(false);
    } else {
      setDeptoScopeIds([]);
      setEsScopeTodos(true);
    }

    if (cuenta.permisosEfectivos?.modulos) {
      const mods = cuenta.permisosEfectivos.modulos;
      setMatrizSwitches({
        dashboard: mods.dashboard || { ver: true },
        hardware: mods.hardware || { ver: true, crear: false, editar: false, eliminar: false },
        consumibles: mods.consumibles || { ver: false, crear: false, editar: false, eliminar: false },
        croquis: mods.croquis || { ver: true, editar_puestos: false },
        usuarios: mods.usuarios || mods.usuarios_ad || { ver: true, crear: false, editar: false }
      });
    } else {
      setMatrizSwitches({
        dashboard: { ver: true },
        hardware: { ver: true, crear: false, editar: false, eliminar: false },
        consumibles: { ver: false, crear: false, editar: false, eliminar: false },
        croquis: { ver: true, editar_puestos: false },
        usuarios: { ver: true, crear: false, editar: false }
      });
    }
  };

  const handleSelectGrupo = (e) => {
    const val = e.target.value;
    setGrupoSeleccionadoId(val);
    if (!val) return;

    const grupoEncontrado = rolesList.find(r => String(r.id) === String(val));
    if (grupoEncontrado) {
      setNombreEditarGrupo(grupoEncontrado.nombre_grupo);
      if (grupoEncontrado.permisos_json?.modulos) {
        const mods = grupoEncontrado.permisos_json.modulos;
        setMatrizSwitches({
          dashboard: mods.dashboard || { ver: true },
          hardware: mods.hardware || { ver: true, crear: false, editar: false, eliminar: false },
          consumibles: mods.consumibles || { ver: false, crear: false, editar: false, eliminar: false },
          croquis: mods.croquis || { ver: true, editar_puestos: false },
          usuarios: mods.usuarios || mods.usuarios_ad || { ver: true, crear: false, editar: false }
        });
      }
      
      if (grupoEncontrado.departamentos_scope && Array.isArray(grupoEncontrado.departamentos_scope)) {
        setDeptoScopeIds(grupoEncontrado.departamentos_scope.map(Number));
        setEsScopeTodos(grupoEncontrado.departamentos_scope.length === 0);
      } else if (grupoEncontrado.departamento_id) {
        setDeptoScopeIds([Number(grupoEncontrado.departamento_id)]);
        setEsScopeTodos(false);
      }
    }
  };

  const toggleSelectTodosDepartamentos = () => {
    setEsScopeTodos(true);
    setDeptoScopeIds([]);
  };

  const toggleSelectDepartamento = (dptoId) => {
    const idNum = Number(dptoId);
    setEsScopeTodos(false);
    
    setDeptoScopeIds(prev => {
      if (prev.includes(idNum)) {
        const filtrados = prev.filter(id => id !== idNum);
        if (filtrados.length === 0) setEsScopeTodos(true);
        return filtrados;
      } else {
        return [...prev, idNum];
      }
    });
  };

  // CREAR NUEVA PLANTILLA
  const handleCreateGrupo = async () => {
    if (!nombreNuevoGrupo.trim()) return;
    try {
      const res = await fetch('/api/auth/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser.username,
          'x-user-rol': currentUser.rol || 'ADMIN'
        },
        body: JSON.stringify({
          nombre_grupo: nombreNuevoGrupo.trim(),
          departamentos_scope: esScopeTodos ? [] : deptoScopeIds,
          permisos_json: { modulos: matrizSwitches }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (showToast) showToast('Error', data.error || 'No se pudo crear la plantilla', 'error');
        return;
      }

      if (showToast) showToast('Plantilla Creada', `Se guardó la plantilla "${nombreNuevoGrupo}".`, 'success');
      setShowModalCrearGrupo(false);
      setNombreNuevoGrupo('');
      
      const rolesUpdated = await fetchJson('/api/auth/roles');
      setRolesList(rolesUpdated);
      if (data.id) setGrupoSeleccionadoId(String(data.id));
    } catch (err) {
      if (showToast) showToast('Error', 'Falló la conexión al crear plantilla', 'error');
    }
  };

  // EDITAR / ACTUALIZAR PLANTILLA
  const handleUpdateGrupo = async () => {
    if (!grupoSeleccionadoId || !nombreEditarGrupo.trim()) return;
    try {
      const res = await fetch(`/api/auth/roles/${grupoSeleccionadoId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser.username,
          'x-user-rol': currentUser.rol || 'ADMIN'
        },
        body: JSON.stringify({
          nombre_grupo: nombreEditarGrupo.trim(),
          departamentos_scope: esScopeTodos ? [] : deptoScopeIds,
          permisos_json: { modulos: matrizSwitches }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (showToast) showToast('Error', data.error || 'No se pudo actualizar la plantilla', 'error');
        return;
      }

      if (showToast) showToast('Plantilla Actualizada', `Se guardaron los cambios en "${nombreEditarGrupo}".`, 'success');
      setShowModalEditarGrupo(false);
      
      const rolesUpdated = await fetchJson('/api/auth/roles');
      setRolesList(rolesUpdated);
    } catch (err) {
      if (showToast) showToast('Error', 'Falló la conexión al actualizar la plantilla', 'error');
    }
  };

  // ELIMINAR PLANTILLA
  const handleDeleteGrupo = () => {
    if (!grupoSeleccionadoId) return;
    const grupo = rolesList.find(r => String(r.id) === String(grupoSeleccionadoId));
    if (!grupo) return;

    pedirConfirmacion({
      title: "Eliminar Plantilla de Permisos",
      message: `¿Estás seguro de eliminar la plantilla "${grupo.nombre_grupo}"? Los usuarios asignados conservarán sus accesos como configuración personalizada.`,
      confirmText: "Sí, Eliminar Plantilla",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/auth/roles/${grupo.id}`, {
            method: 'DELETE',
            headers: { 
              'x-user-name': currentUser.username,
              'x-user-rol': currentUser.rol || 'ADMIN'
            }
          });

          if (res.ok) {
            if (showToast) showToast('Plantilla Eliminada', `La plantilla "${grupo.nombre_grupo}" fue removida.`, 'warning');
            setGrupoSeleccionadoId('');
            const rolesUpdated = await fetchJson('/api/auth/roles');
            setRolesList(rolesUpdated);
          } else {
            const data = await res.json();
            if (showToast) showToast('Error', data.error || 'No se pudo eliminar la plantilla', 'error');
          }
        } catch (err) {
          if (showToast) showToast('Error', 'Falló la conexión al eliminar la plantilla', 'error');
        }
      }
    });
  };

  const toggleSwitch = (modulo, accion) => {
    setMatrizSwitches(prev => {
      const copy = JSON.parse(JSON.stringify(prev));
      if (!copy[modulo]) copy[modulo] = {};
      copy[modulo][accion] = !copy[modulo][accion];
      return copy;
    });
  };

  const handleSavePermisosUser = async () => {
    if (!userPermisosTarget) return;
    try {
      const bodyPayload = {
        grupo_id: grupoSeleccionadoId ? Number(grupoSeleccionadoId) : null,
        departamento_id: (!esScopeTodos && deptoScopeIds.length === 1) ? deptoScopeIds[0] : null,
        departamentos_scope: esScopeTodos ? [] : deptoScopeIds,
        permisos_custom_json: { modulos: matrizSwitches }
      };

      const usernameEjecutor = currentUser?.username || currentUser?.nombre_completo || 'admin';

      const res = await fetch(`/api/auth/users/${userPermisosTarget.id}/permisos`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': usernameEjecutor,
          'x-user-rol': currentUser?.rol || 'ADMIN'
        },
        body: JSON.stringify(bodyPayload)
      });

      const data = await res.json();
      if (!res.ok) {
        if (showToast) showToast('Error', data.error || 'No se pudieron guardar los permisos', 'error');
        return;
      }

      if (showToast) showToast('Permisos Actualizados', `Matriz guardada para ${userPermisosTarget.nombre_completo}.`, 'success');
      setUserPermisosTarget(null);
      loadCuentasYRoles();
    } catch (err) {
      if (showToast) showToast('Error de Conexión', err.message, 'error');
    }
  };

  const handleSaveCuenta = async (e) => {
    e.preventDefault();
    try {
      const url = editingCuenta ? `/api/auth/users/${editingCuenta.id}` : '/api/auth/users';
      const method = editingCuenta ? 'PUT' : 'POST';

      const payload = {
        ...formDataCuenta,
        rol: formDataCuenta.rol,
        nuevoRol: formDataCuenta.rol,
        rolFrontend: formDataCuenta.rol
      };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser.username,
          'x-user-rol': currentUser.rol || 'ADMIN'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        if (showToast) showToast('Error', data.error || 'No se pudo guardar los cambios', 'error');
        return;
      }

      if (showToast) {
        showToast(
          editingCuenta ? 'Cuenta Actualizada' : 'Cuenta Creada',
          `Los cambios en ${formDataCuenta.nombre_completo} se guardaron correctamente.`,
          'success'
        );
      }

      setShowModalCuenta(false);
      setEditingCuenta(null);
      setFormDataCuenta({ nombre_completo: '', email_corporativo: '', username: '', password: '', rol: 'TEC' });

      await loadCuentasYRoles();

    } catch (err) {
      if (showToast) showToast('Error de conexión', 'No se pudo contactar con el servidor', 'error');
    }
  };

  const handleDeleteCuenta = (cuenta) => {
    pedirConfirmacion({
      title: "Eliminar Cuenta del Sistema",
      message: `¿Estás seguro de eliminar la cuenta de ${cuenta.nombre_completo}? Perderá el acceso de forma inmediata.`,
      confirmText: "Sí, Eliminar Cuenta",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/auth/users/${cuenta.id}`, {
            method: 'DELETE',
            headers: { 
              'x-user-name': currentUser.username,
              'x-user-rol': currentUser.rol || 'ADMIN'
            }
          });

          if (res.ok) {
            if (showToast) showToast('Cuenta Eliminada', `La cuenta de ${cuenta.nombre_completo} fue removida.`, 'warning');
            if (cuenta.username === currentUser.username || cuenta.id === currentUser.id) {
              localStorage.removeItem('itam_token');
              localStorage.removeItem('itam_user');
              setCurrentUser(null);
              onClose();
              return;
            }
            loadCuentasYRoles();
          } else {
            const err = await res.json();
            if (showToast) showToast('Error', err.error || 'No se pudo eliminar la cuenta', 'error');
          }
        } catch (err) {
          if (showToast) showToast('Error', 'Falló la conexión al eliminar la cuenta', 'error');
        }
      }
    });
  };

  const renderRolBadge = (rol) => {
    const r = (rol || '').toUpperCase();
    if (r === 'ADMIN' || r === 'ADMINISTRADOR') {
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-bold text-[11px] whitespace-nowrap"><i className="fa-solid fa-shield-halved text-xs"></i> ADMINISTRADOR</span>;
    }
    if (r === 'TEC' || r === 'ANALISTA' || r === 'TÉCNICO IT') {
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 font-mono font-bold text-[11px] whitespace-nowrap"><i className="fa-solid fa-screwdriver-wrench text-xs"></i> TÉCNICO IT</span>;
    }
    return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-mono font-bold text-[11px] whitespace-nowrap"><i className="fa-solid fa-eye text-xs text-slate-400"></i> USUARIO (CONSULTA)</span>;
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-[200] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header Modal */}
        <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shadow-inner">
              <i className="fa-solid fa-gear text-base"></i>
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-sm tracking-wide">Ajustes y Administración del Sistema</h3>
              <p className="text-[11px] text-slate-400">Preferencias de cuenta, roles de acceso y auditoría</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl font-bold p-1 transition">&times;</button>
        </div>

        {/* SUB-NAVEGACIÓN MODAL UNIFICADA (3 PESTAÑAS) */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-5 gap-1">
          {/* 1. MI CUENTA */}
          <button
            onClick={() => setActiveTabConfig('seguridad')}
            className={`px-4 py-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTabConfig === 'seguridad' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-user-shield"></i>
            <span>Mi Cuenta</span>
          </button>
          
          {/* 2. GESTIÓN DE CUENTAS */}
          {currentUser?.rol === 'ADMIN' && (
            <button
              onClick={() => setActiveTabConfig('cuentas')}
              className={`px-4 py-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
                activeTabConfig === 'cuentas' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-users-gear"></i>
              <span>Gestión de Cuentas</span>
            </button>
          )}

          {/* 3. BITÁCORA DE INVENTARIO */}
          {(currentUser?.rol === 'ADMIN' || currentUser?.rol === 'TEC' || currentUser?.rol === 'ANALISTA') && (
            <button
              onClick={() => setActiveTabConfig('logs_inv')}
              className={`px-4 py-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
                activeTabConfig === 'logs_inv' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-boxes-stacked"></i>
              <span>Bitácora de Inventario</span>
            </button>
          )}
        </div>

        {/* CONTENIDO DINÁMICO DE LAS PESTAÑAS */}
        <div className="p-6 flex-1 overflow-y-auto space-y-6 text-xs min-h-[380px]">
          
          {/* PESTAÑA 1: MI CUENTA */}
          {activeTabConfig === 'seguridad' && (
            <div className="space-y-4">
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-4">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                  <i className="fa-solid fa-address-card text-emerald-400"></i>
                  <span>Información de tu Usuario</span>
                </h4>

                {currentUser?.rol === 'ADMIN' && (
                  <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-4">
                    <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                      <i className="fa-solid fa-sliders text-emerald-400"></i>
                      <span>Módulos Opcionales de la Empresa</span>
                    </h4>

                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4">
                      <div>
                        <h5 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                          <i className="fa-solid fa-warehouse text-emerald-400"></i>
                          <span>Módulo de Stock, Almacén y Depósitos</span>
                        </h5>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Habilita la pestaña de Stock/Consumibles y la asignación de ubicación de depósito al registrar activos nuevos.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          const nuevoEstado = !empresaConfig?.usar_almacen;
                          const token = localStorage.getItem('itam_token');
                          try {
                            const res = await fetch('/api/configuracion', {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                              },
                              body: JSON.stringify({
                                ...empresaConfig,
                                usar_almacen: nuevoEstado
                              })
                            });
                            const data = await res.json();
                            if (res.ok) {
                              if (setEmpresaConfig) {
                                setEmpresaConfig(prev => ({ ...prev, usar_almacen: nuevoEstado }));
                              }
                              if (showToast) {
                                showToast(
                                  'Configuración guardada',
                                  nuevoEstado ? 'Módulo de Stock y Depósitos activado.' : 'Módulo de Stock y Depósitos ocultado.',
                                  'success'
                                );
                              }
                            } else if (showToast) {
                              showToast('Error', data.error || 'No se pudo actualizar la configuración', 'error');
                            }
                          } catch (e) {
                            if (showToast) showToast('Error', 'Error de conexión al servidor', 'error');
                          }
                        }}
                        className={`w-12 h-6 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
                          empresaConfig?.usar_almacen ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white transition-transform ${
                            empresaConfig?.usar_almacen ? 'translate-x-6' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Nombre Completo</label>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 font-semibold">
                      {currentUser?.nombre || currentUser?.nombre_completo || 'Usuario del Sistema'}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Usuario / Email Corporativo</label>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 font-mono font-semibold">
                      {currentUser?.username || 'admin'}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-800/60">
                  <span className="text-slate-400 font-medium">Nivel de Acceso Asignado:</span>
                  {renderRolBadge(currentUser?.rol)}
                </div>
              </div>
            </div>
          )}

          {/* PESTAÑA 2: GESTIÓN DE CUENTAS */}
          {activeTabConfig === 'cuentas' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                    <i className="fa-solid fa-users text-emerald-400"></i>
                    <span>Cuentas de Acceso al Sistema</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">Gestiona usuarios, roles y permisos de acceso</p>
                </div>

                <button
                  onClick={() => {
                    setEditingCuenta(null);
                    setFormDataCuenta({ nombre_completo: '', email_corporativo: '', username: '', password: '', rol: 'TEC' });
                    setShowModalCuenta(true);
                  }}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center gap-2 cursor-pointer"
                >
                  <i className="fa-solid fa-user-plus"></i>
                  <span>Nueva Cuenta</span>
                </button>
              </div>

              {isLoadingCuentas ? (
                <div className="p-8 text-center text-slate-400 font-mono">Cargando cuentas de acceso...</div>
              ) : (
                <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/60 text-[10px] text-slate-400 font-bold uppercase">
                        <th className="p-3">Usuario</th>
                        <th className="p-3">Nombre</th>
                        <th className="p-3">Rol</th>
                        <th className="p-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {cuentasList.map(usr => (
                        <tr key={usr.id} className="hover:bg-slate-900/40 transition">
                          <td className="p-3 font-mono text-emerald-400 font-semibold">{usr.username}</td>
                          <td className="p-3 text-slate-200 font-semibold">{usr.nombre_completo}</td>
                          <td className="p-3">{renderRolBadge(usr.rol)}</td>
                          <td className="p-3 text-right space-x-1.5">
                            <button
                              onClick={() => handleOpenPermisos(usr)}
                              className="px-2.5 py-1 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-lg text-[10px] font-bold transition"
                              title="Configurar Permisos RBAC"
                            >
                              <i className="fa-solid fa-sliders"></i> Permisos
                            </button>
                            <button
                              onClick={() => {
                                setEditingCuenta(usr);
                                let rolMapeado = 'TEC';
                                const rDb = (usr.rol || '').toUpperCase();
                                if (rDb.includes('ADMIN')) rolMapeado = 'ADMIN';
                                else if (rDb.includes('TEC') || rDb.includes('ANALISTA')) rolMapeado = 'TEC';
                                else if (rDb.includes('USER') || rDb.includes('CONSULTA') || rDb.includes('AUDITOR')) rolMapeado = 'USER';

                                setFormDataCuenta({
                                  nombre_completo: usr.nombre_completo,
                                  email_corporativo: usr.email_corporativo,
                                  username: usr.username,
                                  password: '',
                                  rol: rolMapeado
                                });
                                setShowModalCuenta(true);
                              }}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] font-bold transition"
                            >
                              <i className="fa-solid fa-pen"></i>
                            </button>
                            <button
                              onClick={() => handleDeleteCuenta(usr)}
                              className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-[10px] font-bold transition"
                            >
                              <i className="fa-solid fa-trash"></i>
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

          {/* PESTAÑA 3: BITÁCORA DE INVENTARIO */}
          {activeTabConfig === 'logs_inv' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                    <i className="fa-solid fa-boxes-stacked text-emerald-400"></i>
                    <span>Bitácora de Movimientos de Inventario</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">Histórico de modificaciones, asignaciones e ingresos de hardware</p>
                </div>
              </div>

              {isLoadingLogsInv ? (
                <div className="p-8 text-center text-slate-400 font-mono">Cargando bitácora de activos...</div>
              ) : (
                <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/60 text-[10px] text-slate-400 font-bold uppercase">
                        <th className="p-3">Acción</th>
                        <th className="p-3">Activo</th>
                        <th className="p-3">Descripción</th>
                        <th className="p-3">Ejecutado Por</th>
                        <th className="p-3">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                      {logsInventario.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="p-6 text-center text-slate-500">No hay registros en la bitácora de inventario</td>
                        </tr>
                      ) : (
                        logsInventario.map(log => (
                          <tr key={log.id} className="hover:bg-slate-900/40 transition">
                            <td className="p-3 font-bold text-emerald-400">{log.accion}</td>
                            <td className="p-3 text-slate-200">{log.codigo_activo || log.entidad_id || 'N/A'}</td>
                            <td className="p-3 text-slate-300">{log.descripcion}</td>
                            <td className="p-3 text-sky-400">{log.usuario_nombre_snapshot || 'Sistema'}</td>
                            <td className="p-3 text-slate-500">{log.created_at}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer Modal Principal */}
        <div className="p-3.5 border-t border-slate-800 bg-slate-950/80 text-right">
          <button onClick={onClose} className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer">
            Cerrar
          </button>
        </div>

      </div>

      {/* =================================================================== */}
      {/* SUB-MODAL 1: CREAR / EDITAR CUENTA                                  */}
      {/* =================================================================== */}
      {showModalCuenta && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[250] animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            
            <div className="p-4 border-b border-slate-800 bg-slate-950 flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold">
                  <i className="fa-solid fa-user-pen"></i>
                </div>
                <h4 className="font-bold text-slate-100 text-xs uppercase tracking-wider">
                  {editingCuenta ? `Editar Cuenta: ${editingCuenta.username}` : 'Nueva Cuenta de Acceso'}
                </h4>
              </div>
              <button onClick={() => setShowModalCuenta(false)} className="text-slate-400 hover:text-slate-200 font-bold text-lg">&times;</button>
            </div>

            <form onSubmit={handleSaveCuenta} className="p-5 space-y-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Nombre Completo</label>
                  <input
                    type="text"
                    required
                    value={formDataCuenta.nombre_completo}
                    onChange={e => setFormDataCuenta({ ...formDataCuenta, nombre_completo: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
      
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Usuario (Login)</label>
                    <input
                      type="text"
                      required
                      disabled={!!editingCuenta}
                      value={formDataCuenta.username}
                      onChange={e => setFormDataCuenta({ ...formDataCuenta, username: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
                      {editingCuenta ? 'Nueva Pass (Opcional)' : 'Contraseña Inicial'}
                    </label>
                    <input
                      type="password"
                      required={!editingCuenta}
                      value={formDataCuenta.password}
                      onChange={e => setFormDataCuenta({ ...formDataCuenta, password: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Rol Base de Sistema</label>
                  <select
                    value={formDataCuenta.rol}
                    onChange={e => setFormDataCuenta({ ...formDataCuenta, rol: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ADMIN">ADMINISTRADOR (Acceso Total)</option>
                    <option value="TEC">TÉCNICO IT (Gestión Operativa)</option>
                    <option value="USER">USUARIO (Solo Consulta)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModalCuenta(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-400 text-xs font-semibold rounded-xl hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-500 text-slate-950 text-xs font-bold rounded-xl hover:bg-emerald-400 shadow-lg shadow-emerald-500/20"
                >
                  Guardar Cuenta
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-MODAL 2: MATRIZ DE PERMISOS RBAC                                */}
      {/* =================================================================== */}
      {userPermisosTarget && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[300] animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header Sub-Modal */}
            <div className="p-4 border-b border-slate-800 bg-slate-950 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold shadow-inner">
                  <i className="fa-solid fa-user-gear text-lg"></i>
                </div>
                <div>
                  <h4 className="font-bold text-slate-100 text-sm tracking-wide">
                    Matriz de Permisos: <span className="text-emerald-400">{userPermisosTarget.nombre_completo}</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">Modifica la plantilla predeterminada o personaliza alcances por área</p>
                </div>
              </div>
              <button onClick={() => setUserPermisosTarget(null)} className="text-slate-400 hover:text-slate-100 text-xl font-bold p-1">&times;</button>
            </div>

            {/* Contenido Sub-Modal */}
            <div className="p-6 flex-1 overflow-y-auto space-y-5 text-xs">
              
              {/* SELECTOR DE PLANTILLA BASE + BARRAS DE ACCIÓN */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 shadow-inner space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Cargar Plantilla Predeterminada</label>
                  
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setShowModalCrearGrupo(true)}
                      className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                      title="Guardar combinación actual como nueva plantilla"
                    >
                      <i className="fa-solid fa-plus"></i> Nueva
                    </button>

                    {grupoSeleccionadoId && (
                      <>
                        <button
                          onClick={() => setShowModalEditarGrupo(true)}
                          className="px-2.5 py-1 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Guardar cambios o renombrar plantilla seleccionada"
                        >
                          <i className="fa-solid fa-pen"></i> Actualizar
                        </button>

                        <button
                          onClick={handleDeleteGrupo}
                          className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          title="Eliminar plantilla seleccionada"
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <select
                  value={grupoSeleccionadoId}
                  onChange={handleSelectGrupo}
                  className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-emerald-500 font-semibold"
                >
                  <option value="">-- Sin Grupo (Personalizado) --</option>
                  {rolesList.map(r => (
                    <option key={r.id} value={r.id}>{r.nombre_grupo}</option>
                  ))}
                </select>
              </div>

              {/* SCOPE POR DEPARTAMENTO MULTI-SELECCIÓN */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 shadow-inner space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <h5 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                      <i className="fa-solid fa-sitemap text-sky-400"></i>
                      <span>Alcance / Scope por Departamento</span>
                    </h5>
                    <p className="text-[10px] text-slate-500">
                      Selecciona una o varias áreas específicas a las que tendrá acceso este usuario.
                    </p>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono border ${
                    esScopeTodos
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                  }`}>
                    {esScopeTodos ? 'Acceso Global' : `${deptoScopeIds.length} Departamentos`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={toggleSelectTodosDepartamentos}
                    className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-2 cursor-pointer border ${
                      esScopeTodos
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <i className={`fa-solid ${esScopeTodos ? 'fa-globe text-emerald-400' : 'fa-globe text-slate-500'}`}></i>
                    <span>-- Todos los Departamentos --</span>
                  </button>

                  {departamentosList.map(dpto => {
                    const isSelected = !esScopeTodos && deptoScopeIds.includes(Number(dpto.id));
                    return (
                      <button
                        key={dpto.id}
                        type="button"
                        onClick={() => toggleSelectDepartamento(dpto.id)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border ${
                          isSelected
                            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 shadow-lg shadow-sky-500/10'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        <i className={`fa-solid ${isSelected ? 'fa-circle-check text-sky-400' : 'fa-building text-slate-600'}`}></i>
                        <span>{dpto.nombre}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MÓDULOS Y ACCIONES DEL SISTEMA */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h5 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-2">
                    <i className="fa-solid fa-sliders text-emerald-400"></i>
                    <span>Permisos por Módulo del Inventario</span>
                  </h5>
                  <span className="text-[10px] text-slate-500 font-mono">Switches encendidos = Habilitado</span>
                </div>

                <div className="space-y-3">
                  
                  {/* CARD 1: DASHBOARD GENERAL */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between hover:border-slate-700 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold">
                        <i className="fa-solid fa-chart-pie"></i>
                      </div>
                      <div>
                        <span className="font-bold text-slate-200 text-xs block">Dashboard General</span>
                        <span className="text-[10px] text-slate-500">Métricas globales de inventario y alertas</span>
                      </div>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!matrizSwitches.dashboard?.ver}
                        onChange={() => toggleSwitch('dashboard', 'ver')}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>

                  {/* CARD 2: EQUIPOS Y HARDWARE */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 hover:border-slate-700 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                          <i className="fa-solid fa-desktop"></i>
                        </div>
                        <div>
                          <span className="font-bold text-slate-200 text-xs block">Equipos y Hardware</span>
                          <span className="text-[10px] text-slate-500">Acceso al catálogo de activos e impresoras</span>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!matrizSwitches.hardware?.ver}
                          onChange={() => toggleSwitch('hardware', 'ver')}
                          className="sr-only peer"
                        />
                        <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>

                    {matrizSwitches.hardware?.ver && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSwitch('hardware', 'crear')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.hardware?.crear
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.hardware?.crear ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Crear / Registrar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSwitch('hardware', 'editar')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.hardware?.editar
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.hardware?.editar ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Editar Fichas</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSwitch('hardware', 'eliminar')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.hardware?.eliminar
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.hardware?.eliminar ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Dar de Baja</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* CARD 3: STOCK Y CONSUMIBLES */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 hover:border-slate-700 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                          <i className="fa-solid fa-boxes-packing"></i>
                        </div>
                        <div>
                          <span className="font-bold text-slate-200 text-xs block">Stock y Consumibles</span>
                          <span className="text-[10px] text-slate-500">Gestión de almacén, tóners y periféricos</span>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!matrizSwitches.consumibles?.ver}
                          onChange={() => toggleSwitch('consumibles', 'ver')}
                          className="sr-only peer"
                        />
                        <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>

                    {matrizSwitches.consumibles?.ver && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSwitch('consumibles', 'crear')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.consumibles?.crear
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.consumibles?.crear ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Crear Insumos</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSwitch('consumibles', 'editar')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.consumibles?.editar
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.consumibles?.editar ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Ajustar Stock (+/-)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* CARD 4: MAPEO Y CROQUIS 2D */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 hover:border-slate-700 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold">
                          <i className="fa-solid fa-map-location-dot"></i>
                        </div>
                        <div>
                          <span className="font-bold text-slate-200 text-xs block">Mapeo y Croquis 2D</span>
                          <span className="text-[10px] text-slate-500">Visualización interactiva de posiciones de planta</span>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!matrizSwitches.croquis?.ver}
                          onChange={() => toggleSwitch('croquis', 'ver')}
                          className="sr-only peer"
                        />
                        <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>

                    {matrizSwitches.croquis?.ver && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSwitch('croquis', 'editar_puestos')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.croquis?.editar_puestos
                              ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.croquis?.editar_puestos ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Mover y Editar Puestos</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* CARD 5: DIRECTORIO DE COLABORADORES */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 hover:border-slate-700 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold">
                          <i className="fa-solid fa-users-gear"></i>
                        </div>
                        <div>
                          <span className="font-bold text-slate-200 text-xs block">Directorio de Colaboradores</span>
                          <span className="text-[10px] text-slate-500">Gestión de personal, cargos y asignaciones</span>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!matrizSwitches.usuarios?.ver}
                          onChange={() => toggleSwitch('usuarios', 'ver')}
                          className="sr-only peer"
                        />
                        <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>

                    {matrizSwitches.usuarios?.ver && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSwitch('usuarios', 'crear')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.usuarios?.crear
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.usuarios?.crear ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Agregar Colaboradores</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSwitch('usuarios', 'editar')}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition flex items-center gap-1.5 cursor-pointer border ${
                            matrizSwitches.usuarios?.editar
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                              : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                        >
                          <i className={`fa-solid ${matrizSwitches.usuarios?.editar ? 'fa-circle-check' : 'fa-circle'}`}></i>
                          <span>Editar Datos y Turnos</span>
                        </button>
                      </div>
                    )}
                  </div>

                </div>
              </div>

            </div>

            {/* Footer Sub-Modal */}
            <div className="p-4 border-t border-slate-800 bg-slate-950 flex justify-end gap-2.5">
              <button
                onClick={() => setUserPermisosTarget(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleSavePermisosUser}
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                Guardar Matriz de Permisos
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-MODAL 3: CREAR PLANTILLA NUEVA                                  */}
      {/* =================================================================== */}
      {showModalCrearGrupo && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[350] animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h4 className="font-bold text-xs text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-bookmark text-emerald-400"></i>
                <span>Guardar Nueva Plantilla</span>
              </h4>
              <button onClick={() => setShowModalCrearGrupo(false)} className="text-slate-400 hover:text-slate-100 font-bold">&times;</button>
            </div>

            <p className="text-[11px] text-slate-400">
              Se guardará la combinación actual de switches y departamentos seleccionados como una plantilla reutilizable.
            </p>

            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Nombre de la Plantilla</label>
              <input
                type="text"
                placeholder="Ej. Supervisor de Operaciones"
                value={nombreNuevoGrupo}
                onChange={e => setNombreNuevoGrupo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowModalCrearGrupo(false)}
                className="px-3.5 py-1.5 bg-slate-800 text-slate-400 text-xs font-semibold rounded-xl hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateGrupo}
                className="px-4 py-1.5 bg-emerald-500 text-slate-950 font-bold text-xs rounded-xl hover:bg-emerald-400 shadow-lg shadow-emerald-500/20"
              >
                Guardar Plantilla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-MODAL 4: ACTUALIZAR / RENOMBRAR PLANTILLA EXISTENTE             */}
      {/* =================================================================== */}
      {showModalEditarGrupo && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-[350] animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h4 className="font-bold text-xs text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-pen-to-square text-sky-400"></i>
                <span>Actualizar Plantilla Existente</span>
              </h4>
              <button onClick={() => setShowModalEditarGrupo(false)} className="text-slate-400 hover:text-slate-100 font-bold">&times;</button>
            </div>

            <p className="text-[11px] text-slate-400">
              Se actualizarán el nombre y la matriz de permisos de la plantilla. Todos los usuarios asignados a este grupo heredarán los cambios.
            </p>

            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Nombre de la Plantilla</label>
              <input
                type="text"
                value={nombreEditarGrupo}
                onChange={e => setNombreEditarGrupo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowModalEditarGrupo(false)}
                className="px-3.5 py-1.5 bg-slate-800 text-slate-400 text-xs font-semibold rounded-xl hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdateGrupo}
                className="px-4 py-1.5 bg-sky-500 text-slate-950 font-bold text-xs rounded-xl hover:bg-sky-400 shadow-lg shadow-sky-500/20"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

window.ModalConfiguracion = ModalConfiguracion;
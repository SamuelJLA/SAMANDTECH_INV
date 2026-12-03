const { useState } = window.React;

window.FichaNocModal = function FichaNocModal({ agente, onClose }) {
  if (!agente) return null;

  // BASE DE CONOCIMIENTO LOCAL: BIBLIOTECA DE ERRORES BSOD Y SOLUCIONES
  const bibliotecaBSOD = {
    "0x0000007E": {
      nombre: "SYSTEM_THREAD_EXCEPTION_NOT_HANDLED",
      causa: "Un hilo del sistema generó una excepción no capturada. Típicamente provocado por drivers corruptos o incompatibles.",
      modulo_comun: "Controladores de Video (NVIDIA/AMD), Tarjetas de Red o Audio Realtek.",
      solucion: "1. Actualizar o revertir el driver de video/red.\n2. Ejecutar 'sfc /scannow' en CMD como Administrador.\n3. Verificar temperaturas del chip gráfico."
    },
    "0x000000EF": {
      nombre: "CRITICAL_PROCESS_DIED",
      causa: "Un proceso crítico para el SO se detuvo de forma abrupta.",
      modulo_comun: "svchost.exe, csrss.exe, o corrupción en el disco C:.",
      solucion: "1. Ejecutar 'DISM /Online /Cleanup-Image /RestoreHealth'.\n2. Comprobar salud del disco con Chkdsk.\n3. Desinstalar parches o software reciente."
    },
    "0x0000000A": {
      nombre: "IRQL_NOT_LESS_OR_EQUAL",
      causa: "Intento de acceso a memoria paginable a un nivel IRQL demasiado alto.",
      modulo_comun: "Módulos de RAM defectuosos o conflicto de drivers antivirus.",
      solucion: "1. Probar diagnóstico de memoria con 'mdsched.exe'.\n2. Limpiar contactos o reemplazar módulos de RAM."
    }
  };

  const infoBSOD = agente.bsod_reciente ? (bibliotecaBSOD[agente.bsod_reciente.code] || {
    nombre: agente.bsod_reciente.alias || "UNHANDLED_KERNEL_EXCEPTION",
    causa: agente.bsod_reciente.causa || "Cierre forzado o fallo de hardware reportado por el lector de Minidump.",
    modulo_comun: "Kernel de Windows / Controlador de Dispositivo no especificado",
    solucion: "1. Inspeccionar logs en C:\\Windows\\Minidump.\n2. Verificar integridad del sistema mediante 'sfc /scannow'."
  }) : null;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[9999] animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
        
        {/* HEADER DEL MODAL */}
        <div className="p-5 bg-slate-950 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center text-lg font-bold">
              <i className="fa-solid fa-microchip"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-100 font-mono">{agente.hostname}</h3>
                <span className={`w-2.5 h-2.5 rounded-full ${agente.status_online ? 'bg-emerald-400 shadow-sm shadow-emerald-500' : 'bg-slate-600'}`}></span>
              </div>
              <p className="text-xs text-slate-400 font-mono">{agente.ip_local} • {agente.usuario_activo} • Uptime: {agente.uptime}</p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition flex items-center justify-center text-sm cursor-pointer"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* CUERPO CON SCROLL */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          
          {/* CUMPLIMIENTO DE SEGURIDAD LOCAL */}
          <div className="grid grid-cols-3 gap-3">
            
            <div className={`p-3 rounded-xl border flex items-center justify-between ${
              agente.edr_status === 'RUNNING' ? 'bg-slate-950 border-slate-800' : 'bg-rose-500/10 border-rose-500/40'
            }`}>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono font-bold block">Estatus EDR</span>
                <span className={`font-mono font-bold ${agente.edr_status === 'RUNNING' ? 'text-emerald-400' : 'text-rose-400 animate-pulse'}`}>
                  {agente.edr_status === 'RUNNING' ? '🟢 Protegido' : '🔴 Servicio Detenido'}
                </span>
              </div>
              <i className={`fa-solid ${agente.edr_status === 'RUNNING' ? 'fa-shield-check text-emerald-400' : 'fa-shield-triangle-exclamation text-rose-400'} text-lg`}></i>
            </div>

            <div className={`p-3 rounded-xl border flex items-center justify-between ${
              agente.firewall_status ? 'bg-slate-950 border-slate-800' : 'bg-rose-500/10 border-rose-500/40'
            }`}>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono font-bold block">Firewall Windows</span>
                <span className={`font-mono font-bold ${agente.firewall_status ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {agente.firewall_status ? '🟢 Habilitado' : '🔴 Deshabilitado'}
                </span>
              </div>
              <i className={`fa-solid ${agente.firewall_status ? 'fa-shield-check text-emerald-400' : 'fa-triangle-exclamation text-rose-400'} text-lg`}></i>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono font-bold block">Procesos Prohibidos</span>
                <span className={`font-mono font-bold ${Array.isArray(agente.procesos_no_autorizados) && agente.procesos_no_autorizados.length > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                  {Array.isArray(agente.procesos_no_autorizados) && agente.procesos_no_autorizados.length > 0 
                    ? agente.procesos_no_autorizados.join(', ') 
                    : 'Ninguno'}
                </span>
              </div>
              <i className="fa-solid fa-ban-bug text-slate-500 text-lg"></i>
            </div>

          </div>

          {/* DIAGNÓSTICO BSOD (PANTALLAZO AZUL) Y BIBLIOTECA DINÁMICA */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-amber-400 flex items-center gap-2 uppercase font-mono text-xs">
                <i className="fa-solid fa-book-bookmark text-amber-400"></i>
                <span>Biblioteca de Diagnóstico BSOD / Pantallazo Azul</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono">Kernel Minidump Reader</span>
            </div>

            {agente.bsod_reciente ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between bg-amber-500/10 p-3 rounded-xl border border-amber-500/30 gap-2">
                  <div>
                    <span className="text-amber-300 font-bold font-mono text-sm block">
                      ⚠️ {agente.bsod_reciente.code} - {infoBSOD?.nombre || 'Error de Kernel'}
                    </span>
                    <span className="text-[10px] text-amber-200/70 font-mono">Registrado el: {agente.bsod_reciente.fecha}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg font-mono text-[10px] font-bold">
                    Minidump detectado
                  </span>
                </div>

                {infoBSOD && (
                  <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-2 text-slate-300">
                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Causa Raíz Probable:</span>
                      <p className="text-slate-200">{infoBSOD.causa}</p>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Módulo o Driver Afectado:</span>
                      <p className="text-sky-300 font-mono">{infoBSOD.modulo_comun}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-800">
                      <span className="text-emerald-400 font-bold block mb-1">Acciones Recomendadas para Soporte IT:</span>
                      <pre className="whitespace-pre-wrap font-sans text-slate-300 bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 leading-relaxed text-[11px]">
                        {infoBSOD.solucion}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800/60 text-center text-slate-400">
                <i className="fa-solid fa-circle-check text-emerald-400 text-lg block mb-1"></i>
                <span>El sistema no ha registrado cierres forzados ni pantallazos azules recientemente.</span>
              </div>
            )}
          </div>

          {/* SECCIÓN WINDOWS UPDATES CATEGORIZADOS */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-sky-400 flex items-center gap-2 uppercase font-mono text-xs">
                <i className="fa-solid fa-arrows-rotate text-sky-400"></i>
                <span>Estado de Windows Updates / Parches de Seguridad</span>
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                {agente.updates_pendientes} Parches Pendientes
              </span>
            </div>

            {agente.updates_pendientes > 0 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-rose-300 font-bold uppercase block">Críticas / Seguridad (KB)</span>
                      <span className="text-lg font-black text-rose-400 font-mono">
                        {agente.updates_detalle?.criticas_seguridad || 0}
                      </span>
                    </div>
                    <i className="fa-solid fa-shield-exclamation text-rose-400 text-lg"></i>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-amber-300 font-bold uppercase block">Recomendadas / Drivers / Preview</span>
                      <span className="text-lg font-black text-amber-400 font-mono">
                        {agente.updates_detalle?.recomendadas || (agente.updates_pendientes - (agente.updates_detalle?.criticas_seguridad || 0))}
                      </span>
                    </div>
                    <i className="fa-solid fa-layer-group text-amber-400 text-lg"></i>
                  </div>
                </div>

                {Array.isArray(agente.updates_detalle?.lista_kbs) && agente.updates_detalle.lista_kbs.length > 0 && (
                  <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-2 font-mono text-[11px]">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Muestra de Paquetes Pendientes:</span>
                    {agente.updates_detalle.lista_kbs.map((kb, idx) => (
                      <div key={idx} className="flex items-center justify-between border-b border-slate-800/50 last:border-none pb-1">
                        <span className="text-slate-300 truncate max-w-[80%]">{kb.title}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          kb.critical ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {kb.kb}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800/60 text-center text-slate-400">
                <i className="fa-solid fa-circle-check text-emerald-400 text-lg block mb-1"></i>
                <span>El sistema operativo está al día con las actualizaciones de seguridad.</span>
              </div>
            )}
          </div>

          {/* SECCIÓN AUDITORÍA DE EXTENSIONES MULTIPERFIL */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-teal-400 flex items-center gap-2 uppercase font-mono text-xs">
                <i className="fa-solid fa-puzzle-piece text-teal-400"></i>
                <span>Extensiones de Navegador & Perfiles Detectados</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                {Array.isArray(agente.extensiones_browser) ? agente.extensiones_browser.length : 0} Instaladas
              </span>
            </div>

            {Array.isArray(agente.extensiones_browser) && agente.extensiones_browser.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                {agente.extensiones_browser.map((ext, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          ext.browser === 'Chrome' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        }`}>
                          {ext.browser}
                        </span>
                        <span className="text-[9px] text-slate-400 font-sans font-semibold bg-slate-800 px-1.5 py-0.5 rounded">
                          Perfil: {ext.perfil || 'Default'}
                        </span>
                      </div>
                      <span className="text-slate-200 font-bold block truncate">{ext.nombre}</span>
                    </div>

                    <button
                      onClick={async () => {
                        await fetch('/api/centinela/excepcion', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ 
                            hostname: agente.hostname, 
                            item_nombre: `${ext.nombre} (${ext.browser} - ${ext.perfil})`, 
                            tipo: 'EXTENSION', 
                            autorizado_por: 'SuperAdmin' 
                          })
                        });
                        alert(`Excepción aprobada para: ${ext.nombre}`);
                      }}
                      title="Aprobar excepción para este perfil"
                      className="px-2 py-1 bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-400 border border-slate-700 rounded-lg text-[10px] transition shrink-0 font-sans cursor-pointer"
                    >
                      <i className="fa-solid fa-check mr-1"></i>
                      Aprobar
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-slate-900/50 rounded-xl border border-slate-800/60 text-center text-slate-500 font-mono text-[11px]">
                No se detectaron extensiones instaladas en los perfiles de Chrome / Edge.
              </div>
            )}
          </div>

          {/* EVENTOS CRÍTICOS DEL VISOR DE EVENTOS DE WINDOWS */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="font-bold text-slate-200 flex items-center gap-2 uppercase font-mono text-xs">
              <i className="fa-solid fa-list-ol text-sky-400"></i>
              <span>Eventos Críticos de Windows (Event Viewer - ÚLTIMOS 7 DÍAS)</span>
            </span>

            {Array.isArray(agente.eventos_criticos) && agente.eventos_criticos.length > 0 ? (
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-300 space-y-2">
                <div className="flex justify-between border-b border-slate-800/80 pb-1 text-[10px] text-slate-500 uppercase">
                  <span>Event ID / Fuente</span>
                  <span>Fecha / Severidad</span>
                </div>
                {agente.eventos_criticos.map((evt, idx) => (
                  <div key={idx} className="flex justify-between items-center pt-1 border-b border-slate-800/40 last:border-none pb-1">
                    <div>
                      <span className="font-bold text-slate-200 block">{evt.mensaje}</span>
                    </div>
                    <div className="text-right">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                        evt.severity === 'CRITICAL' || evt.severity === 'ERROR' 
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' 
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {evt.severity}
                      </span>
                      <span className="text-[9px] text-slate-500 block mt-0.5">{evt.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800/60 text-center text-slate-400">
                <i className="fa-solid fa-circle-check text-emerald-400 text-lg block mb-1"></i>
                <span>No se registraron errores críticos ni advertencias en el Event Viewer recientemente.</span>
              </div>
            )}
          </div>

        </div>

        {/* FOOTER */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold transition cursor-pointer"
          >
            Cerrar Ficha
          </button>
        </div>

      </div>
    </div>
  );
};
const { dbAuditoria } = require('../database');

// util/logger.js

const registrarLogSistema = (usuarioNombre, rol, modulo, accion, descripcion, reqInfo = null) => {
  try {
    let ip = '0.0.0.0';
    let userAgent = 'Desconocido';

    if (reqInfo) {
      if (typeof reqInfo === 'string') {
        ip = reqInfo;
      } else if (reqInfo.ip) {
        ip = reqInfo.ip;
        userAgent = reqInfo.userAgent || 'Desconocido';
      }
    }

    const nombreLimpio = usuarioNombre || 'Sistema';
    const rolLimpio = rol || 'AUDITOR';
    const detalleLimpio = descripcion || 'Evento registrado';

    const stmt = dbAuditoria.prepare(`
      INSERT INTO logs_sistema (
        usuario_nombre,
        usuario_nombre_snapshot, 
        rol,
        categoria, 
        subcategoria, 
        modulo,
        accion,
        descripcion,
        detalles, 
        ip_origen, 
        user_agent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      nombreLimpio,                // usuario_nombre
      nombreLimpio,                // usuario_nombre_snapshot
      rolLimpio,                   // rol
      modulo || 'GENERAL',         // categoria
      accion || 'EVENTO',          // subcategoria
      modulo || 'GENERAL',         // modulo
      accion || 'EVENTO',          // accion
      detalleLimpio,               // descripcion (Satisface restricción NOT NULL)
      detalleLimpio,               // detalles
      ip,                          // ip_origen
      userAgent                    // user_agent
    );
  } catch (err) {
    console.error("Error guardando log de sistema:", err.message);
  }
};

function registrarTrazabilidadActivo(hardwareId, codigoActivo, tipoEvento, usuarioAsignado, puestoCodigo, realizadoPor, detalles) {
  try {
    const stmt = dbAuditoria.prepare(`
      INSERT INTO historial_activos (hardware_id, codigo_activo, tipo_evento, usuario_asignado, puesto_codigo, realizado_por, detalles)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(hardwareId, codigoActivo, tipoEvento, usuarioAsignado || 'N/A', puestoCodigo || 'N/A', realizadoPor, detalles || '');
  } catch (err) {
    console.error("❌ Error guardando trazabilidad de activo:", err.message);
  }
}

module.exports = { registrarLogSistema, registrarTrazabilidadActivo };
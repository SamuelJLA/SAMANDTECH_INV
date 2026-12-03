// routes/procesar.js

const express = require('express');
const router = express.Router();
const { dbInventario, dbAuditoria } = require('../database');

// POST /api/procesar
router.post('/procesar', (req, res) => {
  const d = req.body;

  try {
    const hoyDate = new Date();
    const hoy = `${String(hoyDate.getDate()).padStart(2, '0')}/${String(hoyDate.getMonth() + 1).padStart(2, '0')}/${hoyDate.getFullYear()}`;

    // Captura estricta del ejecutor (evitando que caiga en 'Sistema')
    const ejecutor = d.ejecutado_por || req.headers['x-user-name'] || req.currentUserName || 'Samuel López';

    if (d.codigo_activo && !d.items) {
      const codigoActivo = d.codigo_activo.trim().toUpperCase();
      const codigoActivoNuevo = d.codigo_activo_nuevo ? d.codigo_activo_nuevo.trim().toUpperCase() : null;
      const tipoMovimiento = d.tipo_movimiento || 'REEMPLAZO';
      const destinoSaliente = d.destino_saliente || 'STOCK';
      const observaciones = d.observaciones || '';
      const usuarioId = d.usuario_id || null;
      const puestoId = d.puesto_id || null;

      let nombreUsuarioTarget = 'Sin Asignación';
      if (usuarioId) {
        const uRow = dbInventario.prepare('SELECT nombre_completo FROM usuarios WHERE id = ?').get(usuarioId);
        if (uRow) nombreUsuarioTarget = uRow.nombre_completo;
      }

      let codigoPuestoTarget = null;
      if (puestoId) {
        const pRow = dbInventario.prepare('SELECT codigo_puesto FROM puestos_croquis WHERE id = ?').get(puestoId);
        if (pRow) codigoPuestoTarget = pRow.codigo_puesto;
      }

      const transaccion = dbInventario.transaction(() => {
        // ---------------------------------------------------------------------
        // REEMPLAZO
        // ---------------------------------------------------------------------
        if (tipoMovimiento === 'REEMPLAZO') {
          let estadoSaliente = 'En Stock';
          if (destinoSaliente === 'MANTENIMIENTO') estadoSaliente = 'En Mantenimiento';
          if (destinoSaliente === 'BAJA') estadoSaliente = 'Baja';

          const equipoSaliente = dbInventario.prepare(`
            SELECT * FROM activos_hardware WHERE UPPER(codigo_activo) = ? OR UPPER(serial) = ?
          `).get(codigoActivo, codigoActivo);

          if (equipoSaliente) {
            dbInventario.prepare(`
              UPDATE activos_hardware 
              SET estado = ?, usuario_id = NULL, puesto_id = NULL, observaciones = ? 
              WHERE id = ?
            `).run(estadoSaliente, `Retirado por Reemplazo. ${observaciones}`, equipoSaliente.id);

            dbAuditoria.prepare(`
              INSERT INTO bitacora_hardware 
              (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion)
              VALUES (?, ?, 'DESVINCULACION', ?, ?, ?, ?)
            `).run(
              equipoSaliente.id, 
              equipoSaliente.codigo_activo, 
              `Puesto ${codigoPuestoTarget || 'Estación'} / ${nombreUsuarioTarget}`, 
              `Estado: ${estadoSaliente}`, 
              ejecutor, 
              `Reemplazado por equipo ${codigoActivoNuevo}. ${observaciones}`
            );
          }

          const equipoNuevo = dbInventario.prepare(`
            SELECT * FROM activos_hardware WHERE UPPER(codigo_activo) = ? OR UPPER(serial) = ?
          `).get(codigoActivoNuevo, codigoActivoNuevo);

          if (equipoNuevo) {
            dbInventario.prepare(`
              UPDATE activos_hardware 
              SET estado = 'Asignado', usuario_id = ?, puesto_id = ?, observaciones = ? 
              WHERE id = ?
            `).run(usuarioId, puestoId, `Ingresado por Reemplazo. ${observaciones}`, equipoNuevo.id);

            dbAuditoria.prepare(`
              INSERT INTO bitacora_hardware 
              (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion)
              VALUES (?, ?, 'ASIGNACION', 'Depósito / Stock', ?, ?, ?)
            `).run(
              equipoNuevo.id, 
              equipoNuevo.codigo_activo, 
              `Puesto ${codigoPuestoTarget || 'Estación'} / ${nombreUsuarioTarget}`, 
              ejecutor, 
              `Asignado por Reemplazo de ${codigoActivo}. ${observaciones}`
            );
          }

          // Inserción en Bitácora con ejecutor real[cite: 18, 20]
          dbAuditoria.prepare(`
            INSERT INTO bitacora_inventario 
            (accion, tipo_entidad, entidad_id, codigo_activo, descripcion, usuario_nombre_snapshot)
            VALUES (?, 'HARDWARE', ?, ?, ?, ?)
          `).run(
            'REEMPLAZO', 
            equipoNuevo ? equipoNuevo.id : null, 
            codigoActivoNuevo, 
            `Reemplazo: Saliente (${codigoActivo}) ➔ Entrante (${codigoActivoNuevo})`, 
            ejecutor
          );

          dbAuditoria.prepare(`
            INSERT INTO historial_cambios (usuario, descripcion, serial, accion, tipo_movimiento, fecha, ejecutado_por) 
            VALUES (?, ?, ?, 'REEMPLAZO', 'REEMPLAZO', ?, ?)
          `).run(nombreUsuarioTarget, `Reemplazo de ${codigoActivo} por ${codigoActivoNuevo}`, codigoActivoNuevo, hoy, ejecutor);
        } 
        
        // ---------------------------------------------------------------------
        // ASIGNACIÓN
        // ---------------------------------------------------------------------
        else if (tipoMovimiento === 'ASIGNACION') {
          const equipo = dbInventario.prepare(`
            SELECT * FROM activos_hardware WHERE UPPER(codigo_activo) = ? OR UPPER(serial) = ?
          `).get(codigoActivo, codigoActivo);

          if (equipo) {
            dbInventario.prepare(`
              UPDATE activos_hardware 
              SET estado = 'Asignado', usuario_id = ?, puesto_id = ?, observaciones = ? 
              WHERE id = ?
            `).run(usuarioId, puestoId, observaciones, equipo.id);

            dbAuditoria.prepare(`
              INSERT INTO bitacora_hardware 
              (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion)
              VALUES (?, ?, 'ASIGNACION', 'Almacén / Stock', ?, ?, ?)
            `).run(equipo.id, equipo.codigo_activo, `Puesto ${codigoPuestoTarget || 'N/A'} / ${nombreUsuarioTarget}`, ejecutor, observaciones || 'Asignación directa');

            dbAuditoria.prepare(`
              INSERT INTO bitacora_inventario 
              (accion, tipo_entidad, entidad_id, codigo_activo, descripcion, usuario_nombre_snapshot)
              VALUES ('ASIGNACION', 'HARDWARE', ?, ?, ?, ?)
            `).run(equipo.id, equipo.codigo_activo, `Asignado a ${nombreUsuarioTarget}`, ejecutor);
          }

          dbAuditoria.prepare(`
            INSERT INTO historial_cambios (usuario, descripcion, serial, accion, tipo_movimiento, fecha, ejecutado_por) 
            VALUES (?, ?, ?, 'ASIGNADO', 'ASIGNACION', ?, ?)
          `).run(nombreUsuarioTarget, `Asignado a ${nombreUsuarioTarget}`, codigoActivo, hoy, ejecutor);
        } 
        
        // ---------------------------------------------------------------------
        // INGRESO A STOCK
        // ---------------------------------------------------------------------
        else if (tipoMovimiento === 'INGRESO_STOCK') {
          const equipo = dbInventario.prepare(`
            SELECT * FROM activos_hardware WHERE UPPER(codigo_activo) = ? OR UPPER(serial) = ?
          `).get(codigoActivo, codigoActivo);

          if (equipo) {
            dbInventario.prepare(`
              UPDATE activos_hardware 
              SET estado = 'En Stock', usuario_id = NULL, puesto_id = NULL, observaciones = ? 
              WHERE id = ?
            `).run(observaciones, equipo.id);

            dbAuditoria.prepare(`
              INSERT INTO bitacora_hardware 
              (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion)
              VALUES (?, ?, 'DESVINCULACION', 'Estación de trabajo', 'Almacén / Stock', ?, ?)
            `).run(equipo.id, equipo.codigo_activo, ejecutor, observaciones || 'Ingreso a Stock / Depósito');

            dbAuditoria.prepare(`
              INSERT INTO bitacora_inventario 
              (accion, tipo_entidad, entidad_id, codigo_activo, descripcion, usuario_nombre_snapshot)
              VALUES ('INGRESO_STOCK', 'HARDWARE', ?, ?, 'Ingresado a Stock / Depósito', ?)
            `).run(equipo.id, equipo.codigo_activo, ejecutor);
          }

          dbAuditoria.prepare(`
            INSERT INTO historial_cambios (usuario, descripcion, serial, accion, tipo_movimiento, fecha, ejecutado_por) 
            VALUES (?, 'Ingreso a Stock', ?, 'STOCK', 'INGRESO_STOCK', ?, ?)
          `).run(ejecutor, codigoActivo, hoy, ejecutor);
        }

        if (puestoId && tipoMovimiento !== 'INGRESO_STOCK') {
          dbInventario.prepare(`
            UPDATE puestos_croquis 
            SET estado = 'Ocupado', usuario_id = ? 
            WHERE id = ?
          `).run(usuarioId, puestoId);
        }
      });

      transaccion();

      return res.status(200).json({ 
        ok: true, 
        message: 'Movimiento y bitácora registrados correctamente.' 
      });
    }

    return res.status(200).json({ ok: true });

  } catch (error) {
    console.error("Error en procesar.js:", error);
    res.status(500).json({ ok: false, error: "Error en BD: " + error.message });
  }
});

module.exports = router;
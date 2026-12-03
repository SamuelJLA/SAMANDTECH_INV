const express = require('express');
const router = express.Router();
const { supabase } = require('../database');
const { registrarLogSistema, registrarTrazabilidadActivo } = require('../util/logger');

router.post('/procesar', async (req, res) => {
  const d = req.body;

  try {
    const ejecutor = d.ejecutado_por || req.currentUserName || 'Sistema';
    const companyId = d.company_id || req.currentCompanyId || null;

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
        const { data: uRow } = await supabase.from('profiles').select('full_name').eq('id', usuarioId).single();
        if (uRow) nombreUsuarioTarget = uRow.full_name;
      }

      let codigoPuestoTarget = null;
      if (puestoId) {
        const { data: pRow } = await supabase.from('croquis_puestos').select('codigo_puesto').eq('id', puestoId).single();
        if (pRow) codigoPuestoTarget = pRow.codigo_puesto;
      }

      const buscarActivo = async (codigo) => {
        let query = supabase.from('assets').select('*').or(`codigo_activo.ilike.${codigo},serial_number.ilike.${codigo}`).limit(1);
        if (companyId) query = query.eq('company_id', companyId);
        const { data } = await query;
        return data && data.length > 0 ? data[0] : null;
      };

      if (tipoMovimiento === 'REEMPLAZO') {
        let estadoSaliente = 'En Stock';
        if (destinoSaliente === 'MANTENIMIENTO') estadoSaliente = 'En Mantenimiento';
        if (destinoSaliente === 'BAJA') estadoSaliente = 'Baja';

        const equipoSaliente = await buscarActivo(codigoActivo);
        if (equipoSaliente) {
          await supabase.from('assets').update({
            status: estadoSaliente,
            assigned_user_id: null,
            puesto_id: null,
            notes: `Retirado por Reemplazo. ${observaciones}`
          }).eq('id', equipoSaliente.id);

          await registrarTrazabilidadActivo(
            equipoSaliente.id, equipoSaliente.codigo_activo || codigoActivo, 'DESVINCULACION',
            `Estado: ${estadoSaliente}`, `Puesto ${codigoPuestoTarget || 'Estación'} / ${nombreUsuarioTarget}`,
            ejecutor, `Reemplazado por equipo ${codigoActivoNuevo}. ${observaciones}`, companyId
          );
        }

        const equipoNuevo = codigoActivoNuevo ? await buscarActivo(codigoActivoNuevo) : null;
        if (equipoNuevo) {
          await supabase.from('assets').update({
            status: 'Asignado',
            assigned_user_id: usuarioId,
            puesto_id: puestoId,
            notes: `Ingresado por Reemplazo. ${observaciones}`
          }).eq('id', equipoNuevo.id);

          await registrarTrazabilidadActivo(
            equipoNuevo.id, equipoNuevo.codigo_activo || codigoActivoNuevo, 'ASIGNACION',
            `Puesto ${codigoPuestoTarget || 'Estación'} / ${nombreUsuarioTarget}`, 'Depósito / Stock',
            ejecutor, `Asignado por Reemplazo de ${codigoActivo}. ${observaciones}`, companyId
          );
        }

        await registrarLogSistema(ejecutor, req.currentUserRol, 'HARDWARE', 'REEMPLAZO', `Reemplazo: ${codigoActivo} -> ${codigoActivoNuevo}`, req.ip, companyId);
      } else if (tipoMovimiento === 'ASIGNACION') {
        const equipo = await buscarActivo(codigoActivo);
        if (equipo) {
          await supabase.from('assets').update({
            status: 'Asignado',
            assigned_user_id: usuarioId,
            puesto_id: puestoId,
            notes: observaciones
          }).eq('id', equipo.id);

          await registrarTrazabilidadActivo(
            equipo.id, equipo.codigo_activo || codigoActivo, 'ASIGNACION',
            `Puesto ${codigoPuestoTarget || 'N/A'} / ${nombreUsuarioTarget}`, 'Almacén / Stock',
            ejecutor, observaciones || 'Asignación directa', companyId
          );
          await registrarLogSistema(ejecutor, req.currentUserRol, 'HARDWARE', 'ASIGNACION', `Asignado ${codigoActivo} a ${nombreUsuarioTarget}`, req.ip, companyId);
        }
      } else if (tipoMovimiento === 'INGRESO_STOCK') {
        const equipo = await buscarActivo(codigoActivo);
        if (equipo) {
          await supabase.from('assets').update({
            status: 'En Stock',
            assigned_user_id: null,
            puesto_id: null,
            notes: observaciones
          }).eq('id', equipo.id);

          await registrarTrazabilidadActivo(
            equipo.id, equipo.codigo_activo || codigoActivo, 'DESVINCULACION',
            'Almacén / Stock', 'Estación de trabajo',
            ejecutor, observaciones || 'Ingreso a Stock / Depósito', companyId
          );
          await registrarLogSistema(ejecutor, req.currentUserRol, 'HARDWARE', 'INGRESO_STOCK', `Ingresó ${codigoActivo} a Stock`, req.ip, companyId);
        }
      }

      if (puestoId && tipoMovimiento !== 'INGRESO_STOCK') {
        await supabase.from('croquis_puestos').update({ estado: 'Ocupado', usuario_id: usuarioId }).eq('id', puestoId);
      }

      return res.status(200).json({ ok: true, message: 'Movimiento y bitácora registrados correctamente en Supabase.' });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error en procesar.js:', error);
    res.status(500).json({ ok: false, error: 'Error en Supabase: ' + error.message });
  }
});

module.exports = router;
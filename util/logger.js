const { supabase } = require('../database');

const registrarLogSistema = async (usuarioNombre, rol, modulo, accion, descripcion, reqInfo = null, companyId = null, usuarioId = null) => {
  try {
    let ip = '0.0.0.0';
    if (reqInfo) {
      ip = typeof reqInfo === 'string' ? reqInfo : (reqInfo.ip || '0.0.0.0');
    }

    await supabase.from('logs_sistema').insert([{
      company_id: companyId || null,
      usuario_id: usuarioId || null,
      usuario_nombre: usuarioNombre || 'Sistema',
      rol: rol || 'AUDITOR',
      modulo: modulo || 'GENERAL',
      accion: accion || 'EVENTO',
      descripcion: descripcion || 'Evento registrado',
      detalles: { detalle: descripcion || 'Evento registrado' },
      ip_address: ip
    }]);
  } catch (err) {
    console.error('Error guardando log de sistema:', err.message);
  }
};

async function registrarTrazabilidadActivo(hardwareId, codigoActivo, tipoEvento, usuarioAsignado, puestoCodigo, realizadoPor, detalles, companyId = null) {
  try {
    await supabase.from('asset_history').insert([{
      company_id: companyId || null,
      asset_id: hardwareId,
      hardware_codigo_snapshot: codigoActivo,
      event_type: tipoEvento,
      origen_texto: puestoCodigo || 'N/A',
      destino_texto: usuarioAsignado || 'N/A',
      ejecutado_por_nombre: realizadoPor,
      description: detalles || ''
    }]);
  } catch (err) {
    console.error('Error guardando trazabilidad de activo:', err.message);
  }
}

module.exports = { registrarLogSistema, registrarTrazabilidadActivo };
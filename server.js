require('dotenv').config();
const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

// Conexión a Supabase y Helpers de Auditoría
const { supabase } = require('./database');
const { registrarLogSistema, registrarTrazabilidadActivo } = require('./util/logger');
const procesarRouter = require('./routes/procesar');

// ===================================================================
// CONFIGURACIÓN DEL SERVIDOR (HTTPS LOCAL / HTTP CLOUD) Y WEBSOCKETS
// ===================================================================
const app = express();
const keyPath = path.join(__dirname, 'server.key');
const certPath = path.join(__dirname, 'server.crt');

let server;
let protocolo = 'HTTP';

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  server = https.createServer({
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath)
  }, app);
  protocolo = 'HTTPS';
} else {
  server = http.createServer(app);
}

const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'samandtech_itam_super_secret_key_2026';

app.use((req, res, next) => {
  req.io = io;
  next();
});
app.set('io', io);

io.on('connection', (socket) => {
  console.log(`⚡ Cliente WebSocket conectado: ${socket.id}`);
});

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
});

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ===================================================================
// HELPERS DE CONTEXTO, MULTI-TENANT Y MAPEO DE DATOS
// ===================================================================
const getClientInfo = (req) => {
  let ip = req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : (req.socket?.remoteAddress || req.ip || '0.0.0.0');
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');
  else if (ip === '::1') ip = '127.0.0.1';
  return { ip, userAgent: req.headers['user-agent'] || 'Desconocido' };
};

// Normaliza roles entre HelpDesk (admin, technician, client) e ITAM (ADMIN, ANALISTA, AUDITOR)
function normalizarRol(rolRaw) {
  const r = String(rolRaw || '').toUpperCase().trim();
  if (r === 'ADMIN' || r === 'SUPERADMIN' || r === 'ADMINISTRADOR') return 'ADMIN';
  if (r === 'TEC' || r === 'ANALISTA' || r === 'TECHNICIAN' || r === 'SUPPORT') return 'ANALISTA';
  return 'AUDITOR';
}

// Middleware Global de Identificación JWT y Multi-Tenant
app.use((req, res, next) => {
  const authHeader = req.headers['authorization'];
  let decoded = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
    } catch (e) {
      req.user = null;
    }
  }

  req.currentUserId = decoded?.id || null;
  req.currentUserName = decoded?.nombre || decoded?.username || req.headers['x-user-name'] || 'Anónimo';
  req.currentUserRol = decoded ? normalizarRol(decoded.rol) : 'ANON';

  // Soporte Multi-Tenant: usa el company_id del token, o permite override si es superadmin global (company_id nulo)
  const overrideCompany = req.headers['x-company-id'] || req.query.company_id || req.body?.company_id;
  if (decoded && decoded.company_id) {
    req.currentCompanyId = decoded.company_id;
  } else if (decoded && !decoded.company_id && overrideCompany) {
    req.currentCompanyId = overrideCompany;
  } else {
    req.currentCompanyId = overrideCompany || null;
  }

  next();
});

// Middleware estricto para rutas de escritura
function requerirPermisoEscritura(req, res, next) {
  if (!req.user || req.currentUserRol === 'ANON') {
    return res.status(401).json({ error: 'Sesión no válida o expirada. Inicia sesión nuevamente.' });
  }
  if (req.currentUserRol === 'AUDITOR' || req.currentUserRol === 'USER') {
    return res.status(403).json({
      error: 'Acceso denegado: Tu perfil de Consulta no tiene permisos para modificar registros.'
    });
  }
  next();
}

app.use('/api', procesarRouter);

// Mapea una fila de Supabase 'assets' al formato esperado por el frontend de ITAM
function mapAssetToFrontend(a, profilesMap = {}, deptsMap = {}, puestosMap = {}) {
  const specs = a.specs || {};
  const userObj = a.assigned_user_id ? profilesMap[a.assigned_user_id] : null;
  const deptObj = a.department_id ? deptsMap[a.department_id] : null;
  const puestoObj = a.puesto_id ? puestosMap[a.puesto_id] : null;

  return {
    id: a.id,
    company_id: a.company_id,
    codigo_activo: a.codigo_activo || a.name || `INV-${String(a.id).slice(0, 6).toUpperCase()}`,
    tipo: a.category || specs.tipo || 'Desconocido',
    marca: a.marca || specs.marca || 'Genérico',
    modelo: a.modelo || specs.modelo || a.name || 'Genérico',
    serial: a.serial_number || 'N/A',
    hostname: a.hostname || specs.hostname || 'N/A',
    ip_address: a.ip_address || 'DHCP',
    mac_address: a.mac_address || 'N/A',
    cpu: a.cpu || specs.cpu || null,
    ram: a.ram || specs.ram || null,
    disco: a.disco || specs.disco || null,
    especificaciones: specs.especificaciones || (typeof a.specs === 'string' ? a.specs : '') || '',
    observaciones: a.notes || '',
    estado: a.status || 'En Stock',
    ubicacion: a.ubicacion || specs.ubicacion || 'Almacén Principal',
    ubicacion_deposito: a.ubicacion || specs.ubicacion || 'Almacén Principal',
    puesto_id: a.puesto_id || null,
    usuario_id: a.assigned_user_id || null,
    departamento_id: a.department_id || null,
    fecha_baja: a.fecha_baja || null,
    fecha_registro: a.created_at,
    usuario_nombre: userObj ? userObj.full_name : (a.last_user || null),
    departamento_nombre: deptObj ? deptObj.name : null,
    codigo_puesto: puestoObj ? puestoObj.codigo_puesto : null
  };
}

async function generarCodigoActivo(tipo, companyId) {
  const mapTipo = {
    'Desktop': 'PC', 'Laptop': 'LP', 'Monitor': 'MN', 'Teclado': 'TC',
    'Mouse': 'MS', 'Impresora': 'PR', 'Teléfono': 'TF', 'Líneas': 'LN',
    'Headset': 'HS', 'Cableado': 'CB'
  };
  const prefijoTipo = mapTipo[tipo] || 'EQ';

  let query = supabase
    .from('assets')
    .select('codigo_activo')
    .ilike('codigo_activo', `INV-${prefijoTipo}-%`)
    .order('created_at', { ascending: false })
    .limit(50);

  if (companyId) query = query.eq('company_id', companyId);

  const { data } = await query;
  let maxCorrelativo = 0;

  if (data && data.length > 0) {
    for (const row of data) {
      if (!row.codigo_activo) continue;
      const partes = row.codigo_activo.split('-');
      if (partes.length === 3) {
        const num = parseInt(partes[2], 10);
        if (!isNaN(num) && num > maxCorrelativo) maxCorrelativo = num;
      }
    }
  }

  return `INV-${prefijoTipo}-${String(maxCorrelativo + 1).padStart(4, '0')}`;
}

function normalizarNumeroLinea(str) {
  if (!str) return '';
  let limpio = str.replace(/\D/g, '');
  if (limpio.length === 10 && limpio.startsWith('4')) limpio = '0' + limpio;
  return limpio;
}

// ===================================================================
// EMPRESAS (MULTI-TENANT) & CONFIGURACIÓN WHITE-LABEL
// ===================================================================
app.get('/api/companies', async (req, res) => {
  try {
    let query = supabase.from('companies').select('*').order('name', { ascending: true });
    if (req.currentCompanyId) query = query.eq('id', req.currentCompanyId);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// En GET /api/configuracion
app.get('/api/configuracion', async (req, res) => {
  try {
    if (!req.currentCompanyId) {
      return res.json({
        razon_social: 'SAMANDTECH ITAM',
        rif: 'J-00000000-0',
        direccion: 'Caracas, Venezuela',
        logo_url: '',
        plano_svg: '',
        usar_almacen: false,
        ubicacion_stock_default: 'Almacén Principal'
      });
    }

    const { data: comp } = await supabase.from('companies').select('*').eq('id', req.currentCompanyId).single();
    const { data: mapCfg } = await supabase.from('maps_config').select('*').eq('company_id', req.currentCompanyId).limit(1).maybeSingle();

    res.json({
      id: comp?.id,
      razon_social: comp?.name || 'SAMANDTECH ITAM',
      rif: comp?.rif || 'J-00000000-0',
      direccion: comp?.address || '',
      logo_url: '',
      plano_svg: mapCfg?.image_url || '',
      usar_almacen: Boolean(comp?.usar_almacen),
      ubicacion_stock_default: comp?.ubicacion_stock_default || 'Almacén Principal'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// En PUT /api/configuracion
app.put('/api/configuracion', requerirPermisoEscritura, async (req, res) => {
  try {
    const { razon_social, rif, direccion, plano_svg, usar_almacen, ubicacion_stock_default } = req.body;
    if (!req.currentCompanyId) {
      return res.status(400).json({ error: 'Selecciona primero una empresa cliente para guardar su configuración.' });
    }

    const updateFields = {};
    if (razon_social !== undefined) updateFields.name = razon_social;
    if (rif !== undefined) updateFields.rif = rif;
    if (direccion !== undefined) updateFields.address = direccion;
    if (usar_almacen !== undefined) updateFields.usar_almacen = Boolean(usar_almacen);
    if (ubicacion_stock_default !== undefined) updateFields.ubicacion_stock_default = ubicacion_stock_default || 'Almacén Principal';

    await supabase.from('companies').update(updateFields).eq('id', req.currentCompanyId);

    if (plano_svg) {
      const { data: existingMap } = await supabase.from('maps_config').select('id').eq('company_id', req.currentCompanyId).limit(1).maybeSingle();
      if (existingMap) {
        await supabase.from('maps_config').update({ image_url: plano_svg }).eq('id', existingMap.id);
      } else {
        await supabase.from('maps_config').insert([{ company_id: req.currentCompanyId, name: 'Plano Principal', image_url: plano_svg }]);
      }
    }

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'CONFIGURACION', 'EDITAR', 'Actualizó parámetros corporativos', req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ success: true, message: 'Configuración corporativa actualizada en Supabase.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// AUTENTICACIÓN UNIFICADA (SUPABASE AUTH + PROFILES)
// ===================================================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password, origen_sistema } = req.body;
    const clientInfo = getClientInfo(req);
    const sistemaOrigen = origen_sistema || 'SAMANDTECH ITAM';
    const identificador = (username || '').trim().toLowerCase();

    if (!identificador || !password) {
      return res.status(400).json({ error: 'Debes ingresar tu correo/usuario y contraseña.' });
    }

    // 1. Si no tiene '@', buscar el email asociado en profiles (sam_account_name o full_name)
    let emailLogin = identificador;
    if (!identificador.includes('@')) {
      const { data: profBySam } = await supabase
        .from('profiles')
        .select('email')
        .or(`sam_account_name.ilike.${identificador},full_name.ilike.${identificador}`)
        .limit(1)
        .maybeSingle();

      if (!profBySam || !profBySam.email) {
        await registrarLogSistema(identificador, 'AUDITOR', 'AUTH', 'LOGIN_FALLIDO', `Usuario no encontrado en ${sistemaOrigen}: ${identificador}`, clientInfo.ip);
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }
      emailLogin = profBySam.email;
    }

    // 2. Autenticar contra Supabase Auth (mismas credenciales del Sistema de Tickets)
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: emailLogin,
      password
    });

    if (authError || !authData?.user) {
      await registrarLogSistema(emailLogin, 'AUDITOR', 'AUTH', 'LOGIN_FALLIDO', `Contraseña incorrecta en ${sistemaOrigen}`, clientInfo.ip);
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // 3. Cargar perfil unificado desde 'profiles'
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profile && profile.activo === false) {
      return res.status(403).json({ error: 'Tu cuenta se encuentra desactivada. Contacta al administrador.' });
    }

    const rolNormalizado = normalizarRol(profile?.role || 'ADMIN');
    const nombreCompleto = profile?.full_name || authData.user.email.split('@')[0];
    const companyId = profile?.company_id || null;

    const token = jwt.sign(
      {
        id: authData.user.id,
        username: profile?.sam_account_name || authData.user.email,
        email: authData.user.email,
        nombre: nombreCompleto,
        rol: rolNormalizado,
        company_id: companyId
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    await registrarLogSistema(nombreCompleto, rolNormalizado, 'AUTH', 'LOGIN_EXITOSO', `Inició sesión en ${sistemaOrigen}`, clientInfo.ip, companyId, authData.user.id);

    return res.json({
      token,
      usuario: {
        id: authData.user.id,
        nombre: nombreCompleto,
        nombre_completo: nombreCompleto,
        username: profile?.sam_account_name || authData.user.email,
        email: authData.user.email,
        rol: rolNormalizado,
        company_id: companyId,
        permisos_custom_json: profile?.permisos_custom_json || null
      }
    });
  } catch (err) {
    console.error('Error en /api/auth/login:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { userId, id, newPassword } = req.body;
    const targetId = userId || id || req.currentUserId;

    if (!targetId || !newPassword || newPassword.trim().length < 8) {
      return res.status(400).json({ error: 'Se requiere ID de usuario y una contraseña de al menos 8 caracteres.' });
    }

    const { error } = await supabase.auth.admin.updateUserById(targetId, { password: newPassword.trim() });
    if (error) throw error;

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'AUTH', 'CAMBIO_PASSWORD', 'Actualizó contraseña en Supabase Auth', req.ip, req.currentCompanyId, targetId);
    res.json({ success: true, message: 'Contraseña actualizada exitosamente.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// GESTIÓN DE CUENTAS DE ACCESO Y ROLES (PROFILES & ROLES_PERMISOS)
// ===================================================================
app.get('/api/auth/users', async (req, res) => {
  try {
    let query = supabase.from('profiles').select('*').order('full_name', { ascending: true });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);

    const { data: profiles, error } = await query;
    if (error) throw error;

    const { data: roles } = await supabase.from('roles_permisos').select('*');
    const rolesMap = Object.fromEntries((roles || []).map(r => [r.id, r]));

    const mapped = (profiles || []).map(u => {
      const rolNorm = normalizarRol(u.role);
      const grupo = u.grupo_id ? rolesMap[u.grupo_id] : null;
      return {
        id: u.id,
        nombre_completo: u.full_name || u.email,
        email_corporativo: u.email,
        username: u.sam_account_name || u.email,
        rol: rolNorm,
        rolFrontend: rolNorm === 'ADMIN' ? 'ADMIN' : (rolNorm === 'ANALISTA' ? 'TEC' : 'USER'),
        activo: u.activo !== false ? 1 : 0,
        grupo_id: u.grupo_id || null,
        departamento_id: u.department_id || null,
        nombre_grupo: grupo?.nombre_grupo || null,
        permisos_custom_json: u.permisos_custom_json || null,
        permisosEfectivos: u.permisos_custom_json || grupo?.permisos_json || null
      };
    });

    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/users', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_completo, email_corporativo, username, password, rol } = req.body;
    if (!nombre_completo || !email_corporativo || !password) {
      return res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios.' });
    }

    const rolNorm = normalizarRol(rol);
    const roleHelpdesk = rolNorm === 'ADMIN' ? 'admin' : (rolNorm === 'ANALISTA' ? 'technician' : 'client');

    // Crear usuario en Supabase Auth
    const { data: createdAuth, error: authErr } = await supabase.auth.admin.createUser({
      email: email_corporativo.trim().toLowerCase(),
      password: password.trim(),
      email_confirm: true,
      user_metadata: { full_name: nombre_completo.trim() }
    });

    if (authErr) throw authErr;

    // Actualizar o insertar su fila en 'profiles'
    await supabase.from('profiles').upsert([{
      id: createdAuth.user.id,
      full_name: nombre_completo.trim(),
      email: email_corporativo.trim().toLowerCase(),
      sam_account_name: (username || email_corporativo.split('@')[0]).trim().toLowerCase(),
      role: roleHelpdesk,
      company_id: req.currentCompanyId || null,
      activo: true
    }]);

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'CREAR', `Creó cuenta unificada para ${nombre_completo}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ id: createdAuth.user.id, success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/auth/users/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_completo, email_corporativo, username, password, rol, nuevoRol, rolFrontend } = req.body;
    const rolNorm = normalizarRol(rol || nuevoRol || rolFrontend);
    const roleHelpdesk = rolNorm === 'ADMIN' ? 'admin' : (rolNorm === 'ANALISTA' ? 'technician' : 'client');

    if (password && password.trim() !== '') {
      await supabase.auth.admin.updateUserById(id, { password: password.trim() });
    }

    const updatePayload = { role: roleHelpdesk };
    if (nombre_completo) updatePayload.full_name = nombre_completo.trim();
    if (email_corporativo) updatePayload.email = email_corporativo.trim().toLowerCase();
    if (username) updatePayload.sam_account_name = username.trim().toLowerCase();
    if (rolNorm === 'ADMIN') updatePayload.permisos_custom_json = null;

    const { error } = await supabase.from('profiles').update(updatePayload).eq('id', id);
    if (error) throw error;

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'EDITAR', `Actualizó perfil ${id}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ success: true, message: 'Usuario actualizado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/users/:id/rol', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const rolNorm = normalizarRol(req.body.rol || req.body.nuevoRol);
    const roleHelpdesk = rolNorm === 'ADMIN' ? 'admin' : (rolNorm === 'ANALISTA' ? 'technician' : 'client');

    const { error } = await supabase.from('profiles').update({ role: roleHelpdesk }).eq('id', id);
    if (error) throw error;

    res.json({ success: true, message: `Rol actualizado a ${rolNorm}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/users/:id/permisos', async (req, res) => {
  try {
    const { id } = req.params;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return res.status(401).json({ error: 'Sesión antigua detectada. Cierra sesión y vuelve a entrar.' });
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, permisos_custom_json')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    res.json({
      permisos_custom_json: data?.permisos_custom_json || null,
      permisos: data?.permisos_custom_json || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/users/:id/permisos', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const { grupo_id, departamento_id, permisos_custom_json, permisos } = req.body;
    const objetoPermisos = permisos_custom_json || permisos || null;

    const updateData = { permisos_custom_json: objetoPermisos };
    if (grupo_id !== undefined) updateData.grupo_id = grupo_id || null;
    if (departamento_id !== undefined) updateData.department_id = departamento_id || null;

    const { error } = await supabase.from('profiles').update(updateData).eq('id', id);
    if (error) throw error;

    res.json({ success: true, message: 'Permisos actualizados en Supabase.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/auth/users/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    await supabase.from('profiles').update({ activo: false, fecha_egreso: new Date().toISOString() }).eq('id', id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Plantillas de Roles
app.get('/api/auth/roles', async (req, res) => {
  try {
    let query = supabase.from('roles_permisos').select('*').order('created_at', { ascending: true });
    if (req.currentCompanyId) query = query.or(`company_id.eq.${req.currentCompanyId},company_id.is.null`);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/roles', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_grupo, descripcion, departamentos_scope, permisos_json } = req.body;
    const { data, error } = await supabase.from('roles_permisos').insert([{
      company_id: req.currentCompanyId || null,
      nombre_grupo: nombre_grupo.trim(),
      descripcion: descripcion || '',
      departamentos_scope: departamentos_scope || [],
      permisos_json: permisos_json || {}
    }]).select().single();

    if (error) throw error;
    res.json({ id: data.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/roles/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_grupo, descripcion, departamentos_scope, permisos_json } = req.body;
    const { error } = await supabase.from('roles_permisos').update({
      nombre_grupo: nombre_grupo.trim(),
      descripcion: descripcion || '',
      departamentos_scope: departamentos_scope || [],
      permisos_json: permisos_json || {}
    }).eq('id', req.params.id);

    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/auth/roles/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('profiles').update({ grupo_id: null }).eq('grupo_id', req.params.id);
    await supabase.from('roles_permisos').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// AUDITORÍA Y BITÁCORAS
// ===================================================================
app.get('/api/hardware/:id/trazabilidad', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('asset_history')
      .select('*')
      .eq('asset_id', req.params.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    const mapped = (data || []).map(h => ({
      id: h.id,
      hardware_id: h.asset_id,
      codigo_activo: h.hardware_codigo_snapshot || '',
      tipo_evento: h.event_type,
      usuario_asignado: h.destino_texto || h.technician_email || 'N/A',
      puesto_codigo: h.origen_texto || 'N/A',
      realizado_por: h.ejecutado_por_nombre || h.technician_email || 'Sistema',
      detalles: h.description || '',
      fecha_hora: h.created_at
    }));
    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/bitacora/:hardware_id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('asset_history')
      .select('*')
      .eq('asset_id', req.params.hardware_id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    const mapped = (data || []).map(r => ({
      id: r.id,
      hardware_id: r.asset_id,
      hardware_codigo_snapshot: r.hardware_codigo_snapshot,
      evento_tipo: r.event_type,
      origen_texto: r.origen_texto,
      destino_texto: r.destino_texto,
      ejecutado_por_nombre: r.ejecutado_por_nombre || r.technician_email || 'Sistema',
      motivo_observacion: r.description,
      evidencias_json: r.evidencias_json || null,
      created_at: r.created_at
    }));
    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/logs/bitacora', async (req, res) => {
  try {
    const { hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion, evidencias_json } = req.body;
    const { data, error } = await supabase.from('asset_history').insert([{
      company_id: req.currentCompanyId || null,
      asset_id: hardware_id,
      hardware_codigo_snapshot,
      event_type: evento_tipo,
      origen_texto,
      destino_texto,
      ejecutado_por_nombre: ejecutado_por_nombre || req.currentUserName,
      description: motivo_observacion,
      evidencias_json: evidencias_json || null
    }]).select().single();

    if (error) throw error;
    res.json({ id: data.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/logs/sistema', async (req, res) => {
  try {
    const { categoria, subcategoria, modulo, accion, usuario_nombre_snapshot, usuario_nombre, detalles, descripcion } = req.body;
    const usrName = usuario_nombre_snapshot || usuario_nombre || req.currentUserName || 'Sistema';
    await registrarLogSistema(
      usrName,
      req.currentUserRol,
      categoria || modulo || 'UI_FRONTEND',
      subcategoria || accion || 'EVENTO_UI',
      descripcion || (typeof detalles === 'string' ? detalles : JSON.stringify(detalles || '')),
      req.ip,
      req.currentCompanyId,
      req.currentUserId
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/sistema', async (req, res) => {
  try {
    const { categoria, subcategoria, fecha, page = 1, limit = 12 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 12);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;

    let query = supabase.from('logs_sistema').select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);
    if (categoria && categoria !== 'TODAS') {
      const cats = categoria.split(',').map(c => c.trim().toUpperCase());
      query = query.in('modulo', cats);
    }
    if (subcategoria && subcategoria !== 'TODAS') {
      query = query.eq('accion', subcategoria.trim().toUpperCase());
    }
    if (fecha) {
      query = query.gte('created_at', `${fecha}T00:00:00`).lte('created_at', `${fecha}T23:59:59`);
    }

    const { data, count, error } = await query.range(from, to);
    if (error) throw error;

    const totalLogs = count || 0;
    const totalPages = Math.ceil(totalLogs / limitNum) || 1;
    const mapped = (data || []).map(l => ({
      ...l,
      categoria: l.modulo,
      subcategoria: l.accion,
      usuario_nombre_snapshot: l.usuario_nombre,
      ip_origen: l.ip_address,
      fecha_hora: l.created_at
    }));

    res.json({ logs: mapped, pagination: { totalLogs, totalPages, currentPage: pageNum, limit: limitNum } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/inventario', async (req, res) => {
  try {
    const { accion, fecha, page = 1, limit = 12 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 12);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;

    let query = supabase
      .from('logs_sistema')
      .select('*', { count: 'exact' })
      .in('modulo', ['HARDWARE', 'CONSUMIBLES', 'CROQUIS', 'ACTAS'])
      .order('created_at', { ascending: false });

    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);
    if (accion && accion !== 'TODAS') query = query.eq('accion', accion.trim().toUpperCase());
    if (fecha) query = query.gte('created_at', `${fecha}T00:00:00`).lte('created_at', `${fecha}T23:59:59`);

    const { data, count, error } = await query.range(from, to);
    if (error) throw error;

    const totalLogs = count || 0;
    const totalPages = Math.ceil(totalLogs / limitNum) || 1;
    const mapped = (data || []).map(l => ({
      id: l.id,
      accion: l.accion,
      tipo_entidad: l.modulo,
      codigo_activo: l.modulo,
      descripcion: l.descripcion,
      usuario_nombre_snapshot: l.usuario_nombre,
      created_at: l.created_at
    }));

    res.json({ logs: mapped, pagination: { totalLogs, totalPages, currentPage: pageNum, limit: limitNum } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// DEPARTAMENTOS Y ZONAS (public.departments + department_zones)
// ===================================================================
app.get('/api/departamentos', async (req, res) => {
  try {
    let query = supabase.from('departments').select('*').order('name', { ascending: true });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);
    const { data, error } = await query;
    if (error) throw error;

    res.json((data || []).map(d => ({
      id: d.id,
      nombre: d.name,
      prefijo: d.prefijo || d.name.substring(0, 3).toUpperCase(),
      ubicacion_piso: d.ubicacion_piso,
      x: d.x ?? 50,
      y: d.y ?? 88,
      w: d.w ?? 16,
      h: d.h ?? 12
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/departamentos', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre, prefijo } = req.body;
    if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre es obligatorio.' });

    const valPrefijo = prefijo && prefijo.trim() ? prefijo.trim().toUpperCase() : nombre.trim().substring(0, 3).toUpperCase();
    const { data, error } = await supabase.from('departments').insert([{
      company_id: req.currentCompanyId || null,
      name: nombre.trim(),
      prefijo: valPrefijo
    }]).select().single();

    if (error) throw error;
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'DEPARTAMENTOS', 'CREAR', `Creó departamento ${nombre.trim()}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ id: data.id, nombre: data.name, prefijo: data.prefijo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/departamentos/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre, prefijo } = req.body;
    const updateData = {};
    if (nombre) updateData.name = nombre.trim();
    if (prefijo !== undefined) updateData.prefijo = prefijo.trim().toUpperCase();

    const { error } = await supabase.from('departments').update(updateData).eq('id', req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/departamentos/:id/posicion', requerirPermisoEscritura, async (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    const { error } = await supabase.from('departments').update({ x, y, w: w || 15, h: h || 12 }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/departamentos/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    await supabase.from('profiles').update({ department_id: null }).eq('department_id', id);
    await supabase.from('assets').update({ department_id: null }).eq('department_id', id);
    await supabase.from('departments').delete().eq('id', id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/departamentos/zonas', async (req, res) => {
  try {
    let qDept = supabase.from('departments').select('*');
    let qZonas = supabase.from('department_zones').select('*, departments(name)');
    if (req.currentCompanyId) {
      qDept = qDept.eq('company_id', req.currentCompanyId);
      qZonas = qZonas.eq('company_id', req.currentCompanyId);
    }

    const [{ data: depts }, { data: zonas }] = await Promise.all([qDept, qZonas]);

    const base = (depts || []).map(d => ({
      id: d.id,
      departamento_id: d.id,
      departamento_nombre: d.name,
      x: d.x ?? 50,
      y: d.y ?? 88,
      w: d.w ?? 16,
      h: d.h ?? 12,
      es_secundario: 0,
      uniqueId: `base-${d.id}`
    }));

    const extra = (zonas || []).map(z => ({
      id: z.id,
      departamento_id: z.department_id,
      departamento_nombre: z.departments?.name || 'Área',
      x: z.x,
      y: z.y,
      w: z.w,
      h: z.h,
      es_secundario: 1,
      uniqueId: `extra-${z.id}`
    }));

    res.json([...base, ...extra]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/departamentos/:id/zonas', requerirPermisoEscritura, async (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    const { data, error } = await supabase.from('department_zones').insert([{
      company_id: req.currentCompanyId || null,
      department_id: req.params.id,
      x: x || 30,
      y: y || 30,
      w: w || 15,
      h: h || 12
    }]).select().single();

    if (error) throw error;
    res.json({ id: data.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/departamentos/zonas/:zonaId', requerirPermisoEscritura, async (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    await supabase.from('department_zones').update({ x, y, w, h }).eq('id', req.params.zonaId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/departamentos/zonas/:zonaId', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('department_zones').delete().eq('id', req.params.zonaId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// DASHBOARD & MÉTRICAS
// ===================================================================
app.get('/api/dashboard/metrics', async (req, res) => {
  try {
    let qAssets = supabase.from('assets').select('*');
    let qPuestos = supabase.from('croquis_puestos').select('*').eq('estado', 'Disponible');
    let qCons = supabase.from('consumibles').select('*');

    if (req.currentCompanyId) {
      qAssets = qAssets.eq('company_id', req.currentCompanyId);
      qPuestos = qPuestos.eq('company_id', req.currentCompanyId);
      qCons = qCons.eq('company_id', req.currentCompanyId);
    }

    const [{ data: assets }, { data: puestos }, { data: consumibles }] = await Promise.all([qAssets, qPuestos, qCons]);
    const listaAssets = assets || [];

    const conteoTipos = {};
    listaAssets.forEach(a => {
      const t = a.category || 'Desconocido';
      conteoTipos[t] = (conteoTipos[t] || 0) + 1;
    });

    const hardwarePorTipo = Object.entries(conteoTipos).map(([tipo, cantidad]) => ({ tipo, cantidad }));

    const puestosAreaMap = {};
    (puestos || []).forEach(p => {
      const area = p.piso_area || 'General';
      puestosAreaMap[area] = (puestosAreaMap[area] || 0) + 1;
    });
    const puestosPorArea = Object.entries(puestosAreaMap).map(([piso_area, cantidad]) => ({ piso_area, cantidad }));

    const insumosBajoStockList = (consumibles || []).filter(c => Number(c.stock_actual) <= Number(c.stock_minimo));
    const mantenimientoList = listaAssets.filter(a => a.status === 'En Mantenimiento').map(mapAssetToFrontend);

    res.json({
      totalEquipos: listaAssets.length,
      hardwarePorTipo,
      puestosLibres: (puestos || []).length,
      puestosPorArea,
      insumosBajoStockCount: insumosBajoStockList.length,
      insumosBajoStockList,
      mantenimientoCount: mantenimientoList.length,
      mantenimientoList
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// HARDWARE (public.assets)
// ===================================================================
app.get('/api/hardware', async (req, res) => {
  try {
    let qAssets = supabase.from('assets').select('*').order('created_at', { ascending: false });
    let qProfiles = supabase.from('profiles').select('id, full_name');
    let qDepts = supabase.from('departments').select('id, name');
    let qPuestos = supabase.from('croquis_puestos').select('id, codigo_puesto');

    if (req.currentCompanyId) {
      qAssets = qAssets.eq('company_id', req.currentCompanyId);
      qProfiles = qProfiles.eq('company_id', req.currentCompanyId);
      qDepts = qDepts.eq('company_id', req.currentCompanyId);
      qPuestos = qPuestos.eq('company_id', req.currentCompanyId);
    }

    const [{ data: assets, error }, { data: profiles }, { data: depts }, { data: puestos }] = await Promise.all([
      qAssets, qProfiles, qDepts, qPuestos
    ]);

    if (error) throw error;

    const profilesMap = Object.fromEntries((profiles || []).map(p => [p.id, p]));
    const deptsMap = Object.fromEntries((depts || []).map(d => [d.id, d]));
    const puestosMap = Object.fromEntries((puestos || []).map(p => [p.id, p]));

    res.json((assets || []).map(a => mapAssetToFrontend(a, profilesMap, deptsMap, puestosMap)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/hardware', requerirPermisoEscritura, async (req, res) => {
  try {
    let {
      codigo_activo, tipo, marca, modelo, serial, hostname,
      ip_address, mac_address, especificaciones, observaciones, estado,
      ubicacion, puesto_id, usuario_id, departamento_id, cpu, ram, disco
    } = req.body;

    if (tipo === 'Líneas' || tipo === 'Línea') {
      const serialLimpio = normalizarNumeroLinea(serial);
      const conCero = serialLimpio.startsWith('0') ? serialLimpio : '0' + serialLimpio;
      serial = conCero;
    }

    if (!codigo_activo || codigo_activo.startsWith('INV-HW-')) {
      codigo_activo = await generarCodigoActivo(tipo, req.currentCompanyId);
    }

    const fechaBaja = estado === 'Baja' ? new Date().toISOString() : null;
    const nombreActivo = `${marca || ''} ${modelo || ''}`.trim() || codigo_activo;

    const { data: created, error } = await supabase.from('assets').insert([{
      company_id: req.currentCompanyId || null,
      codigo_activo,
      name: nombreActivo,
      category: tipo || 'Desconocido',
      marca: marca || 'Genérico',
      modelo: modelo || 'Genérico',
      serial_number: serial || null,
      hostname: hostname || 'N/A',
      ip_address: ip_address || 'DHCP',
      mac_address: mac_address || 'N/A',
      cpu: cpu || null,
      ram: ram || null,
      disco: disco || null,
      specs: { especificaciones: especificaciones || '', cpu, ram, disco },
      notes: observaciones || null,
      status: estado || 'En Stock',
      ubicacion: ubicacion || null,
      puesto_id: puesto_id || null,
      assigned_user_id: usuario_id || null,
      department_id: departamento_id || null,
      fecha_baja: fechaBaja
    }]).select().single();

    if (error) throw error;

    if (puesto_id && estado === 'Asignado') {
      await supabase.from('croquis_puestos').update({ estado: 'Ocupado', usuario_id: usuario_id || null }).eq('id', puesto_id);
    }

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'HARDWARE', 'CREAR', `Registró activo ${codigo_activo} (${tipo})`, req.ip, req.currentCompanyId, req.currentUserId);
    await registrarTrazabilidadActivo(created.id, codigo_activo, 'INGRESO', null, null, req.currentUserName, 'Ingreso inicial de equipo al inventario', req.currentCompanyId);

    if (req.io) req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_CREADO', codigo_activo, ejecutor: req.currentUserName });
    res.json({ id: created.id, codigo_activo, message: 'Activo guardado en Supabase exitosamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/hardware/lote', requerirPermisoEscritura, async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Datos de lote inválidos.' });
    }

    const filasInsertar = [];
    for (const eq of items) {
      const codigo = eq.codigo_activo || await generarCodigoActivo(eq.tipo, req.currentCompanyId);
      filasInsertar.push({
        company_id: req.currentCompanyId || null,
        codigo_activo: codigo,
        name: `${eq.marca || ''} ${eq.modelo || ''}`.trim() || codigo,
        category: eq.tipo || 'Desconocido',
        marca: eq.marca || 'Genérico',
        modelo: eq.modelo || 'Genérico',
        serial_number: eq.serial || null,
        status: eq.estado || 'En Stock',
        ubicacion: eq.ubicacion || 'Almacén Principal',
        cpu: eq.cpu || null,
        ram: eq.ram || null,
        disco: eq.disco || null,
        specs: { especificaciones: eq.especificaciones || '', cpu: eq.cpu, ram: eq.ram, disco: eq.disco },
        notes: eq.observaciones || null,
        fecha_baja: eq.estado === 'Baja' ? new Date().toISOString() : null
      });
    }

    const { error } = await supabase.from('assets').insert(filasInsertar);
    if (error) throw error;

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'HARDWARE', 'CREAR_LOTE', `Registró lote de ${items.length} activos`, req.ip, req.currentCompanyId, req.currentUserId);
    if (req.io) req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_LOTE', cantidad: items.length });

    res.json({ success: true, message: `Se insertaron ${items.length} equipos en Supabase.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/hardware/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    let {
      marca, modelo, serial, mac_address, hostname,
      ip_address, especificaciones, observaciones, estado,
      ubicacion, ubicacion_deposito, usuario_id, departamento_id, puesto_id, cpu, ram, disco
    } = req.body;

    const { data: hwPrevio } = await supabase.from('assets').select('*').eq('id', id).single();

    if (estado === 'En Stock' || (!usuario_id && !puesto_id && !departamento_id)) {
      usuario_id = null;
      departamento_id = null;
      puesto_id = null;
      if (estado !== 'Baja' && estado !== 'En Mantenimiento') estado = 'En Stock';
    } else if (usuario_id || puesto_id || departamento_id) {
      if (estado !== 'Baja' && estado !== 'En Mantenimiento') estado = 'Asignado';
    }

    const ubicacionFinal = estado === 'En Stock' ? (ubicacion || ubicacion_deposito || 'Almacén Principal') : null;

    const { error } = await supabase.from('assets').update({
      name: `${marca || ''} ${modelo || ''}`.trim() || hwPrevio?.name,
      marca: marca || '',
      modelo: modelo || '',
      serial_number: serial || 'N/A',
      mac_address: mac_address || 'N/A',
      hostname: hostname || 'N/A',
      ip_address: ip_address || 'DHCP',
      cpu: cpu !== undefined ? cpu : hwPrevio?.cpu,
      ram: ram !== undefined ? ram : hwPrevio?.ram,
      disco: disco !== undefined ? disco : hwPrevio?.disco,
      specs: { ...(hwPrevio?.specs || {}), especificaciones: especificaciones || '', cpu, ram, disco },
      notes: observaciones || '',
      status: estado,
      ubicacion: ubicacionFinal,
      assigned_user_id: usuario_id || null,
      department_id: departamento_id || null,
      puesto_id: puesto_id || null,
      fecha_baja: estado === 'Baja' ? (hwPrevio?.fecha_baja || new Date().toISOString()) : null
    }).eq('id', id);

    if (error) throw error;

    await supabase.from('asset_users').delete().eq('asset_id', id);
    if (usuario_id) {
      await supabase.from('asset_users').insert([{ asset_id: id, user_id: usuario_id, turno_asignado: 'Diurno' }]);
    }

    const tag = hwPrevio?.codigo_activo || id;
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'HARDWARE', 'EDITAR', `Actualizó activo ${tag}`, req.ip, req.currentCompanyId, req.currentUserId);

    if (req.io) req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_EDITADO', id });
    res.json({ success: true, message: 'Activo actualizado en Supabase correctamente.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/hardware/:id/estado', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const { nuevoEstado, usuario_id, puesto_id } = req.body;
    const { data: equipo } = await supabase.from('assets').select('codigo_activo').eq('id', id).single();

    const { error } = await supabase.from('assets').update({
      status: nuevoEstado,
      assigned_user_id: usuario_id || null,
      puesto_id: puesto_id || null,
      fecha_baja: nuevoEstado === 'Baja' ? new Date().toISOString() : null
    }).eq('id', id);

    if (error) throw error;
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'HARDWARE', 'CAMBIO_ESTADO', `Equipo ${equipo?.codigo_activo || id} pasó a ${nuevoEstado}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ success: true, nuevoCodigo: equipo?.codigo_activo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/hardware/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const { data: hw } = await supabase.from('assets').select('codigo_activo').eq('id', id).single();
    const { error } = await supabase.from('assets').delete().eq('id', id);
    if (error) throw error;

    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'HARDWARE', 'ELIMINAR', `Eliminó activo ${hw?.codigo_activo || id}`, req.ip, req.currentCompanyId, req.currentUserId);
    if (req.io) req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_ELIMINADO', id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// CONSUMIBLES Y LICENCIAS
// ===================================================================
app.get('/api/consumibles', async (req, res) => {
  try {
    let query = supabase.from('consumibles').select('*').order('categoria', { ascending: true });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/consumibles', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id, nombre, categoria, stock_actual, stock_minimo, ubicacion_deposito } = req.body;
    if (id) {
      const { error } = await supabase.from('consumibles').update({
        nombre,
        categoria,
        stock_actual: Number(stock_actual),
        stock_minimo: Number(stock_minimo),
        ubicacion_deposito
      }).eq('id', id);
      if (error) throw error;
      await registrarLogSistema(req.currentUserName, req.currentUserRol, 'CONSUMIBLES', 'EDITAR', `Actualizó insumo ${nombre}`, req.ip, req.currentCompanyId, req.currentUserId);
    } else {
      const { error } = await supabase.from('consumibles').insert([{
        company_id: req.currentCompanyId || null,
        nombre,
        categoria,
        stock_actual: Number(stock_actual),
        stock_minimo: Number(stock_minimo),
        ubicacion_deposito: ubicacion_deposito || 'Almacén Principal'
      }]);
      if (error) throw error;
      await registrarLogSistema(req.currentUserName, req.currentUserRol, 'CONSUMIBLES', 'CREAR', `Creó insumo ${nombre}`, req.ip, req.currentCompanyId, req.currentUserId);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/consumibles/:id/stock', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id } = req.params;
    const { delta } = req.body;
    const { data: current } = await supabase.from('consumibles').select('stock_actual, nombre').eq('id', id).single();
    if (!current) return res.status(404).json({ error: 'Ítem no encontrado' });

    const newStock = Math.max(0, Number(current.stock_actual) + Number(delta));
    await supabase.from('consumibles').update({ stock_actual: newStock }).eq('id', id);
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'CONSUMIBLES', 'AJUSTE_STOCK', `Ajustó stock de ${current.nombre} a ${newStock}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ id, stock_actual: newStock });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/consumibles/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('consumibles').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/licencias', async (req, res) => {
  res.json([]);
});

// ===================================================================
// CROQUIS, PUESTOS Y MUEBLES
// ===================================================================
app.get('/api/croquis', async (req, res) => {
  try {
    let qPuestos = supabase.from('croquis_puestos').select('*');
    let qAssets = supabase.from('assets').select('*').not('puesto_id', 'is', null);
    let qProfiles = supabase.from('profiles').select('id, full_name, sam_account_name, activo');

    if (req.currentCompanyId) {
      qPuestos = qPuestos.eq('company_id', req.currentCompanyId);
      qAssets = qAssets.eq('company_id', req.currentCompanyId);
      qProfiles = qProfiles.eq('company_id', req.currentCompanyId);
    }

    const [{ data: puestos, error }, { data: assets }, { data: profiles }] = await Promise.all([qPuestos, qAssets, qProfiles]);
    if (error) throw error;

    const profilesMap = Object.fromEntries((profiles || []).map(p => [p.id, p]));

    const result = (puestos || []).map(p => {
      const hwPuesto = (assets || []).filter(a => a.puesto_id === p.id);
      const mainHw = hwPuesto[0] || null;
      const userIds = new Set();
      if (p.usuario_id) userIds.add(p.usuario_id);
      hwPuesto.forEach(h => { if (h.assigned_user_id) userIds.add(h.assigned_user_id); });

      const usuariosList = Array.from(userIds)
        .map(uid => profilesMap[uid])
        .filter(u => u && u.activo !== false)
        .map(u => ({ id: u.id, nombre_completo: u.full_name, sam_account_name: u.sam_account_name }));

      return {
        id: p.id,
        codigo_puesto: p.codigo_puesto,
        x: p.x,
        y: p.y,
        piso_area: p.piso_area,
        punto_red: p.punto_red,
        hardware_id: mainHw?.id || null,
        codigo_activo: mainHw?.codigo_activo || null,
        hardware_modelo: mainHw?.modelo || null,
        hardware_serial: mainHw?.serial_number || null,
        hostname: mainHw?.hostname || null,
        ip_address: mainHw?.ip_address || null,
        usuario_nombre: usuariosList[0]?.nombre_completo || null,
        usuario_id: usuariosList[0]?.id || null,
        usuariosList,
        hardware_count: hwPuesto.length
      };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/croquis/disponibilidad-departamento', async (req, res) => {
  try {
    let qDepts = supabase.from('departments').select('*').order('name', { ascending: true });
    let qPuestos = supabase.from('croquis_puestos').select('*');
    let qAssets = supabase.from('assets').select('puesto_id').not('puesto_id', 'is', null);

    if (req.currentCompanyId) {
      qDepts = qDepts.eq('company_id', req.currentCompanyId);
      qPuestos = qPuestos.eq('company_id', req.currentCompanyId);
      qAssets = qAssets.eq('company_id', req.currentCompanyId);
    }

    const [{ data: depts }, { data: puestos }, { data: assets }] = await Promise.all([qDepts, qPuestos, qAssets]);
    const puestosConHw = new Set((assets || []).map(a => a.puesto_id));

    const stats = (depts || []).map(d => {
      const prefijo = d.prefijo || d.name.substring(0, 3).toUpperCase();
      const pertenecientes = (puestos || []).filter(p =>
        (p.codigo_puesto && p.codigo_puesto.toUpperCase().startsWith(`${prefijo}-`)) ||
        (p.piso_area && p.piso_area.toLowerCase().includes(d.name.toLowerCase()))
      );
      const ocupados = pertenecientes.filter(p => p.usuario_id || puestosConHw.has(p.id)).length;
      return {
        id: d.id,
        nombre: d.name,
        prefijo,
        total: pertenecientes.length,
        libres: pertenecientes.length - ocupados,
        ocupados
      };
    });

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/croquis/puesto/:id/detalle', async (req, res) => {
  try {
    const { id } = req.params;
    const { data: puesto } = await supabase.from('croquis_puestos').select('*').eq('id', id).single();
    if (!puesto) return res.status(404).json({ error: 'Puesto no encontrado' });

    const { data: hwRaw } = await supabase.from('assets').select('*').eq('puesto_id', id).eq('status', 'Asignado');
    const hardware = (hwRaw || []).map(h => mapAssetToFrontend(h));
    const pcPrincipal = hardware.find(h => h.tipo === 'Desktop' || h.tipo === 'Laptop') || null;

    const userIds = new Set();
    if (puesto.usuario_id) userIds.add(puesto.usuario_id);
    (hwRaw || []).forEach(h => { if (h.assigned_user_id) userIds.add(h.assigned_user_id); });

    let usuarios = [];
    if (userIds.size > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name, turno').in('id', Array.from(userIds));
      usuarios = (profs || []).map(u => ({ id: u.id, nombre_completo: u.full_name, turno: u.turno || 'Diurno' }));
    }

    res.json({
      puesto: { ...puesto, usuario_nombre: usuarios[0]?.nombre_completo || null },
      pcPrincipal,
      hardware,
      usuarios
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/croquis/puesto', requerirPermisoEscritura, async (req, res) => {
  try {
    const { codigo_puesto, x, y, piso_area, punto_red } = req.body;
    const codigoFinal = codigo_puesto ? codigo_puesto.trim() : `PT-${Date.now().toString().slice(-4)}`;

    const { data, error } = await supabase.from('croquis_puestos').insert([{
      company_id: req.currentCompanyId || null,
      codigo_puesto: codigoFinal,
      x: parseFloat(x) || 0,
      y: parseFloat(y) || 0,
      piso_area: piso_area || 'Área General',
      punto_red: (punto_red && punto_red.trim() !== 'N/A') ? punto_red.trim() : null,
      estado: 'Disponible'
    }]).select().single();

    if (error) throw error;
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'CROQUIS', 'CREAR_PUESTO', `Creó puesto ${codigoFinal}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ id: data.id, codigo_puesto: codigoFinal, message: 'Puesto creado en Supabase' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/puesto/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { codigo_puesto, punto_red, piso_area, usuario_id } = req.body;
    const { error } = await supabase.from('croquis_puestos').update({
      codigo_puesto: codigo_puesto.trim(),
      punto_red: (punto_red && punto_red.trim() !== 'N/A') ? punto_red.trim() : null,
      piso_area: piso_area || 'Área General',
      usuario_id: usuario_id || null
    }).eq('id', req.params.id);

    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/puesto/:id/posicion', requerirPermisoEscritura, async (req, res) => {
  try {
    const { x, y } = req.body;
    await supabase.from('croquis_puestos').update({ x, y }).eq('id', req.params.id);
    if (req.io) req.io.emit('croquis_actualizado', { tipo: 'MOVER_PUESTO', puestoId: req.params.id, x, y });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/croquis/puesto/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('assets').update({ puesto_id: null }).eq('puesto_id', req.params.id);
    await supabase.from('croquis_puestos').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/croquis/puesto/:puestoId/usuario/:usuarioId', requerirPermisoEscritura, async (req, res) => {
  try {
    const { puestoId, usuarioId } = req.params;
    await supabase.from('assets').update({ assigned_user_id: null }).eq('puesto_id', puestoId).eq('assigned_user_id', usuarioId);
    await supabase.from('croquis_puestos').update({ usuario_id: null }).eq('id', puestoId).eq('usuario_id', usuarioId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/croquis/transferir-estacion', requerirPermisoEscritura, async (req, res) => {
  try {
    const { origen_puesto_id, destino_puesto_id, hardware_ids = [], usuario_ids = [] } = req.body;
    if (!origen_puesto_id || !destino_puesto_id) return res.status(400).json({ error: 'Origen y destino requeridos.' });

    if (hardware_ids.length > 0) {
      await supabase.from('assets').update({ puesto_id: destino_puesto_id }).in('id', hardware_ids);
    }

    if (usuario_ids.length > 0) {
      await supabase.from('assets').update({ puesto_id: destino_puesto_id }).eq('puesto_id', origen_puesto_id).in('assigned_user_id', usuario_ids);
      await supabase.from('croquis_puestos').update({ usuario_id: null }).eq('id', origen_puesto_id).in('usuario_id', usuario_ids);
      await supabase.from('croquis_puestos').update({ usuario_id: usuario_ids[0], estado: 'Ocupado' }).eq('id', destino_puesto_id);
    }

    if (req.io) req.io.emit('croquis_actualizado', { tipo: 'TRANSFERENCIA_COMPLETA' });
    res.json({ ok: true, message: 'Estación transferida en Supabase.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Muebles
app.get('/api/croquis/muebles', async (req, res) => {
  try {
    let query = supabase.from('croquis_muebles').select('*').order('created_at', { ascending: true });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/croquis/muebles', requerirPermisoEscritura, async (req, res) => {
  try {
    const { codigo, tipo, x, y, w, h, rotacion } = req.body;
    const { data, error } = await supabase.from('croquis_muebles').insert([{
      company_id: req.currentCompanyId || null,
      codigo: codigo || 'MESA-NUEVA',
      tipo: tipo || 'MESA_STANDARD',
      x: parseFloat(x) || 30,
      y: parseFloat(y) || 30,
      w: parseFloat(w) || 6,
      h: parseFloat(h) || 4,
      rotacion: parseInt(rotacion, 10) || 0
    }]).select().single();

    if (error) throw error;
    res.json({ id: data.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/muebles/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { x, y, w, h, rotacion, tipo, codigo } = req.body;
    await supabase.from('croquis_muebles').update({ x, y, w, h, rotacion, tipo, codigo }).eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/croquis/muebles/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('croquis_muebles').delete().eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// ACTAS DE ENTREGA Y PAPELERA
// ===================================================================
app.get('/api/actas', async (req, res) => {
  try {
    const { tipo } = req.query;
    let query = supabase.from('actas_entrega').select('*').order('created_at', { ascending: false });
    if (req.currentCompanyId) query = query.eq('company_id', req.currentCompanyId);

    if (tipo === 'historico') {
      query = query.eq('archivado', true);
    } else {
      query = query.eq('archivado', false);
      if (tipo === 'pendientes') query = query.in('estado', ['PENDIENTE_AMBAS', 'PENDIENTE_TECNOLOGIA', 'PENDIENTE_RECEPTOR']);
      if (tipo === 'activas') query = query.eq('estado', 'ACTIVA');
    }

    const { data, error } = await query;
    if (error) throw error;
    res.json((data || []).map(a => ({ ...a, fecha_creacion: a.created_at })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/actas/crear', requerirPermisoEscritura, async (req, res) => {
  try {
    const datos = req.body;
    const { count } = await supabase.from('actas_entrega').select('*', { count: 'exact', head: true });
    const codigo_acta = `ACT-${new Date().getFullYear()}-${String((count || 0) + 1).padStart(4, '0')}`;

    const tieneReceptor = Boolean(datos.firma_receptor_b64 && datos.firma_receptor_b64.length > 50);
    const tieneEmisor = Boolean(datos.firma_emisor_b64 && datos.firma_emisor_b64.length > 50);
    let estado = 'PENDIENTE_AMBAS';
    if (tieneReceptor && tieneEmisor) estado = 'ACTIVA';
    else if (tieneReceptor) estado = 'PENDIENTE_TECNOLOGIA';
    else if (tieneEmisor) estado = 'PENDIENTE_RECEPTOR';

    const { error } = await supabase.from('actas_entrega').insert([{
      company_id: req.currentCompanyId || null,
      codigo_acta,
      nombre_emisor: (datos.emisor_nombre || req.currentUserName).toUpperCase(),
      ci_emisor: datos.emisor_ci || 'N/A',
      cargo_emisor: (datos.emisor_cargo || 'ESPECIALISTA IT').toUpperCase(),
      nombre_receptor: datos.nombre,
      ci_receptor: datos.ci,
      depto_receptor: datos.depto,
      cargo_receptor: datos.cargo,
      tipo_equipo: datos.tipo_equipo || 'DISPOSITIVOS Y EQUIPOS ELECTRÓNICOS',
      detalles_tecnicos: datos.detalles_tecnicos || '',
      datos_json: datos,
      firma_emisor_b64: datos.firma_emisor_b64 || null,
      firma_receptor_b64: datos.firma_receptor_b64 || null,
      estado
    }]);

    if (error) throw error;
    await registrarLogSistema(req.currentUserName, req.currentUserRol, 'ACTAS', 'CREAR', `Generó acta ${codigo_acta}`, req.ip, req.currentCompanyId, req.currentUserId);
    res.json({ success: true, codigo_acta, estado });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/actas/:id/firmar', async (req, res) => {
  try {
    const { firma_emisor_b64, firma_receptor_b64, fecha_firmado } = req.body;
    const { data: actual } = await supabase.from('actas_entrega').select('*').eq('id', req.params.id).single();
    if (!actual) return res.status(404).json({ error: 'Acta no encontrada' });

    const emisorFinal = firma_emisor_b64 || actual.firma_emisor_b64 || null;
    const receptorFinal = firma_receptor_b64 || actual.firma_receptor_b64 || null;
    const tieneEmisor = Boolean(emisorFinal && emisorFinal.length > 50);
    const tieneReceptor = Boolean(receptorFinal && receptorFinal.length > 50);

    let nuevoEstado = 'PENDIENTE_AMBAS';
    if (tieneEmisor && tieneReceptor) nuevoEstado = 'ACTIVA';
    else if (tieneEmisor) nuevoEstado = 'PENDIENTE_RECEPTOR';
    else if (tieneReceptor) nuevoEstado = 'PENDIENTE_TECNOLOGIA';

    await supabase.from('actas_entrega').update({
      firma_emisor_b64: emisorFinal,
      firma_receptor_b64: receptorFinal,
      estado: nuevoEstado,
      fecha_firmado: fecha_firmado || actual.fecha_firmado || new Date().toISOString()
    }).eq('id', req.params.id);

    res.json({ success: true, estado: nuevoEstado });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/actas/:id/archivar', requerirPermisoEscritura, async (req, res) => {
  try {
    await supabase.from('actas_entrega').update({ archivado: true, estado: 'HISTORICO' }).eq('id', req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/papelera', async (req, res) => {
  try {
    let qHw = supabase.from('assets').select('*').eq('status', 'Baja').order('fecha_baja', { ascending: false });
    let qUsr = supabase.from('profiles').select('*').eq('activo', false).order('fecha_egreso', { ascending: false });

    if (req.currentCompanyId) {
      qHw = qHw.eq('company_id', req.currentCompanyId);
      qUsr = qUsr.eq('company_id', req.currentCompanyId);
    }

    const [{ data: hw }, { data: usr }] = await Promise.all([qHw, qUsr]);

    res.json({
      hardware: (hw || []).map(h => ({ ...mapAssetToFrontend(h), categoria_papelera: 'HARDWARE' })),
      usuarios: (usr || []).map(u => ({
        id: u.id,
        nombre_completo: u.full_name,
        sam_account_name: u.sam_account_name,
        cargo: u.cargo,
        fecha_egreso: u.fecha_egreso,
        categoria_papelera: 'USUARIO'
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/papelera/restaurar', requerirPermisoEscritura, async (req, res) => {
  try {
    const { id, tipo } = req.body;
    if (tipo === 'HARDWARE') {
      await supabase.from('assets').update({ status: 'En Stock', fecha_baja: null }).eq('id', id);
    } else if (tipo === 'USUARIO') {
      await supabase.from('profiles').update({ activo: true, fecha_egreso: null }).eq('id', id);
    }
    res.json({ success: true, message: 'Elemento restaurado con éxito' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// DIRECTORIO DE COLABORADORES Y VISTAS 360° (CRUZADO CON TICKETS)
// ===================================================================
app.get('/api/usuarios', async (req, res) => {
  try {
    let qProf = supabase.from('profiles').select('*').order('full_name', { ascending: true });
    let qDept = supabase.from('departments').select('id, name');
    if (req.currentCompanyId) {
      qProf = qProf.eq('company_id', req.currentCompanyId);
      qDept = qDept.eq('company_id', req.currentCompanyId);
    }

    const [{ data: profs, error }, { data: depts }] = await Promise.all([qProf, qDept]);
    if (error) throw error;

    const deptsMap = Object.fromEntries((depts || []).map(d => [d.id, d.name]));

    res.json((profs || []).map(p => ({
      id: p.id,
      sam_account_name: p.sam_account_name || (p.email ? p.email.split('@')[0] : ''),
      nombre_completo: p.full_name || p.email,
      email: p.email,
      departamento_id: p.department_id || null,
      departamento_nombre: p.department_id ? deptsMap[p.department_id] : null,
      cargo: p.cargo || null,
      turno: p.turno || 'Diurno',
      activo: p.activo !== false ? 1 : 0,
      fecha_egreso: p.fecha_egreso || null
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/usuarios', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_completo, sam_account_name, email, cargo, departamento_id } = req.body;
    if (!nombre_completo) return res.status(400).json({ error: 'Nombre completo obligatorio.' });

    const sam = (sam_account_name || nombre_completo.toLowerCase().replace(/\s+/g, '.')).trim().toLowerCase();
    const correo = (email || `${sam}@cliente.local`).trim().toLowerCase();

    // Crea registro en Auth + Profile para que también pueda abrir tickets en el HelpDesk
    const { data: authCreated, error: authErr } = await supabase.auth.admin.createUser({
      email: correo,
      password: `Samandtech${Date.now().toString().slice(-4)}*`,
      email_confirm: true
    });
    if (authErr) throw authErr;

    await supabase.from('profiles').upsert([{
      id: authCreated.user.id,
      full_name: nombre_completo.trim(),
      email: correo,
      sam_account_name: sam,
      cargo: cargo || null,
      department_id: departamento_id || null,
      company_id: req.currentCompanyId || null,
      role: 'client',
      activo: true
    }]);

    res.json({ id: authCreated.user.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/usuarios/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_completo, sam_account_name, cargo, departamento_id, activo, turno } = req.body;
    const valActivo = activo !== undefined ? Boolean(Number(activo)) : true;

    await supabase.from('profiles').update({
      full_name: nombre_completo?.trim(),
      sam_account_name: sam_account_name?.trim().toLowerCase(),
      cargo: cargo || null,
      department_id: departamento_id || null,
      turno: turno || 'Diurno',
      activo: valActivo,
      fecha_egreso: valActivo ? null : new Date().toISOString()
    }).eq('id', req.params.id);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/usuarios/:id/360', async (req, res) => {
  try {
    const { id } = req.params;
    const { data: p } = await supabase.from('profiles').select('*, departments(name)').eq('id', id).single();
    if (!p) return res.status(404).json({ error: 'Usuario no encontrado' });

    const { data: hwRaw } = await supabase.from('assets').select('*, croquis_puestos(codigo_puesto)').eq('assigned_user_id', id);
    const { data: puesto } = await supabase.from('croquis_puestos').select('*').eq('usuario_id', id).limit(1).maybeSingle();

    res.json({
      usuario: {
        id: p.id,
        nombre_completo: p.full_name,
        sam_account_name: p.sam_account_name,
        email: p.email,
        cargo: p.cargo,
        turno: p.turno || 'Diurno',
        departamento_nombre: p.departments?.name || null
      },
      puestoAsignado: puesto || null,
      hardwareAsignado: (hwRaw || []).map(h => ({
        ...mapAssetToFrontend(h),
        codigo_puesto: h.croquis_puestos?.codigo_puesto || null
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/hardware/:id/360', async (req, res) => {
  try {
    const { id } = req.params;
    const { data: hw } = await supabase.from('assets').select('*').eq('id', id).single();
    if (!hw) return res.status(404).json({ error: 'Equipo no encontrado' });

    const puesto = hw.puesto_id
      ? (await supabase.from('croquis_puestos').select('*').eq('id', hw.puesto_id).single()).data
      : null;

    let usuarios = [];
    if (hw.assigned_user_id) {
      const { data: u } = await supabase.from('profiles').select('*, departments(name)').eq('id', hw.assigned_user_id).single();
      if (u) {
        usuarios.push({
          id: u.id,
          nombre_completo: u.full_name,
          sam_account_name: u.sam_account_name,
          cargo: u.cargo,
          departamento_nombre: u.departments?.name || null,
          turno_asignado: u.turno || 'Diurno'
        });
      }
    }

    // Historial + Tickets asociados en el HelpDesk
    const [{ data: hist }, { data: ticketsRelacionados }] = await Promise.all([
      supabase.from('asset_history').select('*').eq('asset_id', id).order('created_at', { ascending: false }),
      supabase.from('tickets').select('id, ticket_number, subject, status, priority, created_at').eq('asset_id', id).order('created_at', { ascending: false })
    ]);

    const historial = (hist || []).map(h => ({
      id: h.id,
      tipo_evento: h.event_type,
      detalles: h.description,
      realizado_por: h.ejecutado_por_nombre || h.technician_email || 'Sistema',
      fecha_hora: h.created_at
    }));

    res.json({
      hardware: mapAssetToFrontend(hw),
      usuario: usuarios[0] || null,
      usuarios,
      puesto: puesto || null,
      historial,
      tickets: ticketsRelacionados || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// CATCH-ALL FRONTEND
// ===================================================================
app.get('/*', (req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/js/') || req.path.includes('.')) {
    return res.status(404).send('Archivo o endpoint no encontrado');
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (process.env.VERCEL !== '1') {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 SAMANDTECH ITAM (${protocolo}) conectado a Supabase en puerto ${PORT}`);
  });
}

module.exports = app;
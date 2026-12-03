const express = require('express');
const https = require('https');
const fs = require('fs');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

// Importación de la base de datos dual y los logger helpers
const { dbInventario, dbAuditoria } = require('./database');
const { registrarLogSistema, registrarTrazabilidadActivo } = require('./util/logger');

// ===================================================================
// INICIALIZACIÓN Y MIGRACIONES DE BASE DE DATOS (ESQUEMA BASE)
// ===================================================================

// Migraciones de columnas en tablas core
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN fecha_baja DATETIME;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN ubicacion TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN ubicacion_deposito TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN cpu TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN ram TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE activos_hardware ADD COLUMN disco TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE usuarios ADD COLUMN fecha_egreso DATETIME;`); } catch (e) {}

// Tabla de Configuración White-Label por Cliente
try {
  dbInventario.prepare(`
    CREATE TABLE IF NOT EXISTS configuracion_empresa (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      razon_social TEXT DEFAULT 'EMPRESA CLIENTE, C.A.',
      rif TEXT DEFAULT 'J-00000000-0',
      direccion TEXT DEFAULT '',
      logo_url TEXT DEFAULT '/assets/img/logo-default.png',
      plano_svg TEXT DEFAULT 'plano_base.svg',
      ubicacion_stock_default TEXT DEFAULT 'Almacén Principal',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  dbInventario.prepare(`
    INSERT OR IGNORE INTO configuracion_empresa (id, razon_social, rif)
    VALUES (1, 'EMPRESA CLIENTE, C.A.', 'J-00000000-0')
  `).run();
} catch (e) {
  console.error("Error inicializando tabla configuracion_empresa:", e.message);
}

// Tabla de Actas de Entrega
try {
  dbInventario.prepare(`
    CREATE TABLE IF NOT EXISTS actas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo_acta TEXT UNIQUE NOT NULL,
      nombre_emisor TEXT,
      ci_emisor TEXT,
      cargo_emisor TEXT,
      nombre_receptor TEXT,
      ci_receptor TEXT,
      depto_receptor TEXT,
      cargo_receptor TEXT,
      tipo_equipo TEXT,
      detalles_tecnicos TEXT,
      datos_json TEXT,
      firma_emisor_b64 TEXT,
      firma_receptor_b64 TEXT,
      estado TEXT DEFAULT 'PENDIENTE_AMBAS',
      archivado INTEGER DEFAULT 0,
      fecha_firmado DATETIME,
      fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
} catch (e) {
  console.error("Error inicializando tabla actas:", e.message);
}

try { dbInventario.exec(`ALTER TABLE actas ADD COLUMN archivado INTEGER DEFAULT 0;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE actas ADD COLUMN fecha_firmado DATETIME;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE actas ADD COLUMN firma_emisor_b64 TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE actas ADD COLUMN firma_receptor_b64 TEXT;`); } catch (e) {}
try { dbInventario.exec(`ALTER TABLE actas ADD COLUMN estado TEXT DEFAULT 'PENDIENTE_AMBAS';`); } catch (e) {}

// Tabla de Muebles e Infraestructura Móvil en Croquis
try {
  dbInventario.prepare(`
    CREATE TABLE IF NOT EXISTS croquis_muebles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT,
      tipo TEXT DEFAULT 'MESA_STANDARD',
      x REAL NOT NULL,
      y REAL NOT NULL,
      w REAL DEFAULT 6.0,
      h REAL DEFAULT 4.0,
      rotacion INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
} catch (e) {
  console.error("Error creando tabla croquis_muebles:", e.message);
}

// Migraciones para Auditoría y Bitácora
try { dbAuditoria.exec(`UPDATE logs_sistema SET usuario_nombre = 'Sistema' WHERE usuario_nombre IS NULL;`); } catch (e) {}
try { dbAuditoria.exec(`UPDATE logs_sistema SET rol = 'AUDITOR' WHERE rol IS NULL;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN rol TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN categoria TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN subcategoria TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN usuario_nombre_snapshot TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN detalles TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN ip_origen TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`ALTER TABLE logs_sistema ADD COLUMN user_agent TEXT;`); } catch (e) {}
try { dbAuditoria.exec(`UPDATE logs_sistema SET descripcion = 'Sin descripción' WHERE descripcion IS NULL;`); } catch (e) {}

try {
  dbAuditoria.prepare(`
    CREATE TABLE IF NOT EXISTS bitacora_inventario (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      accion TEXT NOT NULL,
      tipo_entidad TEXT NOT NULL,
      entidad_id INTEGER,
      codigo_activo TEXT,
      descripcion TEXT,
      usuario_nombre_snapshot TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
} catch (e) {
  console.error("Error creando tabla bitacora_inventario:", e.message);
}

// ===================================================================
// CONFIGURACIÓN DEL SERVIDOR HTTPS Y WEBSOCKETS
// ===================================================================
const app = express();

const sslOptions = {
  key: fs.readFileSync(path.join(__dirname, 'server.key')),
  cert: fs.readFileSync(path.join(__dirname, 'server.crt'))
};

const server = https.createServer(sslOptions, app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'samandtech_itam_secret_key_change_me';
const procesarRouter = require('./routes/procesar');

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.set('io', io);

io.on('connection', (socket) => {
  console.log(`⚡ Cliente WebSocket conectado: ${socket.id}`);
});

// Configuración SMTP vía variables de entorno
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
app.use(express.json({ limit: '10mb' }));
app.use('/api', procesarRouter);
app.use(express.static(path.join(__dirname, 'public')));

// Helper para extraer IP limpia y User-Agent
const getClientInfo = (req) => {
  let ip = req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : (req.socket?.remoteAddress || req.ip || '0.0.0.0');

  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');
  else if (ip === '::1') ip = '127.0.0.1';

  return { ip, userAgent: req.headers['user-agent'] || 'Desconocido' };
};

// Middleware Global de Identificación para Auditoría
app.use((req, res, next) => {
  let userNombre = req.headers['x-user-name'];
  let userRol = req.headers['x-user-rol'] || req.headers['x-user-role'];

  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      if (!userNombre) userNombre = decoded.username;
      if (!userRol) userRol = decoded.rol;
    } catch (e) {}
  }

  req.currentUserName = userNombre || 'Sistema';
  req.currentUserRol = (userRol || 'ADMIN').toUpperCase();
  next();
});

// Middleware para verificar permisos de escritura
function requerirPermisoEscritura(req, res, next) {
  const userRol = req.currentUserRol;
  if (userRol === 'AUDITOR' || userRol === 'USER') {
    return res.status(403).json({
      error: 'Acceso denegado: El perfil de Consulta no tiene permisos para modificar datos.'
    });
  }
  next();
}

// ===================================================================
// FUNCIONES AUXILIARES
// ===================================================================
function generarCodigoActivo(tipo) {
  const mapTipo = {
    'Desktop': 'PC', 'Laptop': 'LP', 'Monitor': 'MN', 'Teclado': 'TC',
    'Mouse': 'MS', 'Impresora': 'PR', 'Teléfono': 'TF', 'Líneas': 'LN',
    'Headset': 'HS', 'Cableado': 'CB'
  };

  const prefijoTipo = mapTipo[tipo] || 'EQ';

  const row = dbInventario.prepare(`
    SELECT codigo_activo FROM activos_hardware 
    WHERE codigo_activo LIKE ? OR codigo_activo LIKE ?
    ORDER BY id DESC LIMIT 1
  `).get(`INV-${prefijoTipo}-%`, `ST-${prefijoTipo}-%`);

  let correlativo = 1;
  if (row && row.codigo_activo) {
    const partes = row.codigo_activo.split('-');
    if (partes.length === 3) {
      correlativo = parseInt(partes[2], 10) + 1;
    }
  }

  return `INV-${prefijoTipo}-${String(correlativo).padStart(4, '0')}`;
}

function normalizarNumeroLinea(str) {
  if (!str) return '';
  let limpio = str.replace(/\D/g, '');
  if (limpio.length === 10 && limpio.startsWith('4')) {
    limpio = '0' + limpio;
  }
  return limpio;
}

const registrarBitacoraInventario = (accion, tipoEntidad, entidadId, codigoActivo, descripcion, usuarioNombre) => {
  try {
    dbAuditoria.prepare(`
      INSERT INTO bitacora_inventario (accion, tipo_entidad, entidad_id, codigo_activo, descripcion, usuario_nombre_snapshot)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(accion, tipoEntidad, entidadId || null, codigoActivo || 'N/A', descripcion || '', usuarioNombre || 'Sistema');
  } catch (err) {
    console.error("Error al escribir en bitacora_inventario:", err.message);
  }
};

// ===================================================================
// CONFIGURACIÓN DE EMPRESA (WHITE-LABEL)
// ===================================================================
app.get('/api/configuracion', (req, res) => {
  try {
    const config = dbInventario.prepare('SELECT * FROM configuracion_empresa WHERE id = 1').get();
    res.json(config || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/configuracion', requerirPermisoEscritura, (req, res) => {
  try {
    const { razon_social, rif, direccion, logo_url, plano_svg, ubicacion_stock_default } = req.body;
    dbInventario.prepare(`
      UPDATE configuracion_empresa
      SET razon_social = COALESCE(?, razon_social),
          rif = COALESCE(?, rif),
          direccion = COALESCE(?, direccion),
          logo_url = COALESCE(?, logo_url),
          plano_svg = COALESCE(?, plano_svg),
          ubicacion_stock_default = COALESCE(?, ubicacion_stock_default),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `).run(razon_social, rif, direccion, logo_url, plano_svg, ubicacion_stock_default);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'CONFIGURACION', 'EDITAR', 'Actualizó parámetros corporativos de la instancia', req.ip);
    res.json({ success: true, message: 'Configuración corporativa actualizada.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// AUTHENTICATION & SESSION MANAGEMENT
// ===================================================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password, origen_sistema } = req.body;
    const clientInfo = getClientInfo(req);
    const sistemaOrigen = origen_sistema || 'SAMANDTECH ITAM';

    const user = dbAuditoria.prepare(`
      SELECT id, nombre_completo, username, rol, password_hash, permisos_custom_json 
      FROM usuarios_app 
      WHERE username = ?
    `).get(username);

    if (!user) {
      registrarLogSistema(username || 'Desconocido', 'AUDITOR', 'AUTH', 'LOGIN_FALLIDO', `Intento fallido en ${sistemaOrigen} con usuario: ${username}`, clientInfo.ip);
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      registrarLogSistema(user.nombre_completo || user.username, user.rol || 'AUDITOR', 'AUTH', 'LOGIN_FALLIDO', `Contraseña incorrecta para ${user.username}`, clientInfo.ip);
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, rol: user.rol },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    registrarLogSistema(user.nombre_completo || user.username, user.rol || 'ADMIN', 'AUTH', 'LOGIN_EXITOSO', `Inició sesión en ${sistemaOrigen}`, clientInfo.ip);

    return res.json({
      token,
      usuario: {
        id: user.id,
        nombre: user.nombre_completo,
        nombre_completo: user.nombre_completo,
        username: user.username,
        rol: user.rol || 'ADMIN',
        permisos_custom_json: user.permisos_custom_json ? JSON.parse(user.permisos_custom_json) : null
      }
    });
  } catch (err) {
    console.error("Error en /api/auth/login:", err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/verify-otp', (req, res) => {
  try {
    const { username } = req.body;
    const user = dbAuditoria.prepare('SELECT * FROM usuarios_app WHERE username = ?').get(username.trim().toLowerCase());
    if (!user) return res.status(401).json({ error: 'Usuario no encontrado' });

    const payloadUsuario = {
      id: user.id,
      username: user.username,
      nombre: user.nombre_completo,
      email: user.email_corporativo,
      rol: user.rol
    };

    if (user.debe_cambiar_pass === 1) {
      return res.json({ success: true, requirePasswordChange: true, userId: user.id, user: payloadUsuario });
    }

    const token = jwt.sign({ id: user.id, username: user.username, rol: user.rol }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ success: true, requirePasswordChange: false, token, user: payloadUsuario });
  } catch (err) {
    res.status(500).json({ error: "Error verificando código" });
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { userId, id, username, newPassword } = req.body;
    const targetId = userId || id;

    if ((!targetId && !username) || !newPassword) {
      return res.status(400).json({ error: 'Faltan datos requeridos (usuario o contraseña).' });
    }

    if (newPassword.trim().length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    }

    const hash = await bcrypt.hash(newPassword, 10);

    if (targetId) {
      dbAuditoria.prepare(`UPDATE usuarios_app SET password_hash = ?, debe_cambiar_pass = 0 WHERE id = ?`).run(hash, targetId);
    } else {
      dbAuditoria.prepare(`UPDATE usuarios_app SET password_hash = ?, debe_cambiar_pass = 0 WHERE username = ? OR email_corporativo = ?`).run(hash, username, username);
    }

    const user = dbAuditoria.prepare(`
      SELECT id, username, nombre_completo, email_corporativo, rol 
      FROM usuarios_app WHERE id = ? OR username = ?
    `).get(targetId || username, username || '');

    registrarLogSistema(user.username, user.rol, 'AUTH', 'CAMBIO_PASSWORD', 'Actualizó su contraseña personal', req.ip);

    const token = jwt.sign({ id: user.id, username: user.username, rol: user.rol }, JWT_SECRET, { expiresIn: '8h' });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        nombre: user.nombre_completo,
        email: user.email_corporativo,
        rol: user.rol
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Error actualizando la contraseña: " + err.message });
  }
});

// ===================================================================
// GESTIÓN DE CUENTAS DE ACCESO Y ROLES (auditoria.db)
// ===================================================================
app.get('/api/auth/users', (req, res) => {
  try {
    const users = dbAuditoria.prepare(`
      SELECT 
        u.id, u.nombre_completo, u.email_corporativo, u.username, u.rol, u.activo, u.creado_en,
        u.grupo_id, u.departamento_id, u.permisos_custom_json,
        r.nombre_grupo, r.permisos_json as permisos_grupo_base
      FROM usuarios_app u
      LEFT JOIN roles_permisos r ON u.grupo_id = r.id
      ORDER BY u.id ASC
    `).all();

    const usersMapped = users.map(u => {
      const permisosGrupo = u.permisos_grupo_base ? JSON.parse(u.permisos_grupo_base) : null;
      const permisosCustom = u.permisos_custom_json ? JSON.parse(u.permisos_custom_json) : null;

      return {
        ...u,
        rolFrontend: u.rol === 'ADMIN' ? 'ADMIN' : (u.rol === 'ANALISTA' ? 'TEC' : 'USER'),
        permisosEfectivos: permisosCustom || permisosGrupo || null
      };
    });

    res.json(usersMapped);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/users', requerirPermisoEscritura, async (req, res) => {
  try {
    const { nombre_completo, email_corporativo, username, password, rol } = req.body;

    if (!nombre_completo || !email_corporativo || !username || !password) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }

    let rolFinal = rol;
    if (rol === 'TEC' || !rol) rolFinal = 'ANALISTA';
    else if (rol === 'USER') rolFinal = 'AUDITOR';

    const hash = await bcrypt.hash(password, 10);

    const result = dbAuditoria.prepare(`
      INSERT INTO usuarios_app (nombre_completo, email_corporativo, username, password_hash, rol, debe_cambiar_pass)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(nombre_completo.trim(), email_corporativo.trim(), username.trim().toLowerCase(), hash, rolFinal);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'CREAR', `Creó cuenta de acceso para ${nombre_completo.trim()} (${username.trim()})`, req.ip);
    res.json({ id: result.lastInsertRowid, success: true });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'El nombre de usuario o correo ya existe.' });
    }
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/auth/roles', (req, res) => {
  try {
    const roles = dbAuditoria.prepare('SELECT * FROM roles_permisos ORDER BY id ASC').all();
    res.json(roles.map(r => ({ ...r, permisos_json: JSON.parse(r.permisos_json || '{}') })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/roles', requerirPermisoEscritura, (req, res) => {
  try {
    const { nombre_grupo, descripcion, departamento_id, permisos_json } = req.body;
    const jsonStr = typeof permisos_json === 'object' ? JSON.stringify(permisos_json) : permisos_json;

    const info = dbAuditoria.prepare(`
      INSERT INTO roles_permisos (nombre_grupo, descripcion, departamento_id, permisos_json)
      VALUES (?, ?, ?, ?)
    `).run(nombre_grupo.trim(), descripcion || '', departamento_id || null, jsonStr);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'ROLES_PERMISOS', 'CREAR', `Creó plantilla de rol: ${nombre_grupo}`, req.ip);
    res.json({ id: info.lastInsertRowid, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/roles/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_grupo, descripcion, departamento_id, permisos_json } = req.body;
    const jsonStr = typeof permisos_json === 'object' ? JSON.stringify(permisos_json) : permisos_json;

    const grupo = dbAuditoria.prepare('SELECT * FROM roles_permisos WHERE id = ?').get(id);
    if (!grupo) return res.status(404).json({ error: 'La plantilla de permisos no existe.' });

    dbAuditoria.prepare(`
      UPDATE roles_permisos SET nombre_grupo = ?, descripcion = ?, departamento_id = ?, permisos_json = ? WHERE id = ?
    `).run(nombre_grupo.trim(), descripcion || '', departamento_id || null, jsonStr, id);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'ROLES_PERMISOS', 'EDITAR', `Actualizó plantilla de rol: ${nombre_grupo}`, req.ip);
    res.json({ success: true, message: 'Plantilla de rol actualizada exitosamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/auth/roles/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const grupo = dbAuditoria.prepare('SELECT * FROM roles_permisos WHERE id = ?').get(id);
    if (!grupo) return res.status(404).json({ error: 'La plantilla no existe' });

    dbAuditoria.prepare('UPDATE usuarios_app SET grupo_id = NULL WHERE grupo_id = ?').run(id);
    dbAuditoria.prepare('DELETE FROM roles_permisos WHERE id = ?').run(id);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'ROLES_PERMISOS', 'ELIMINAR', `Eliminó la plantilla: ${grupo.nombre_grupo}`, req.ip);
    res.json({ success: true, message: 'Plantilla eliminada correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/users/:id/permisos', (req, res) => {
  try {
    const user = dbAuditoria.prepare('SELECT id, permisos_custom_json FROM usuarios_app WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    let permisosParsed = null;
    if (user.permisos_custom_json) {
      try {
        permisosParsed = typeof user.permisos_custom_json === 'string' ? JSON.parse(user.permisos_custom_json) : user.permisos_custom_json;
      } catch (e) {}
    }

    res.json({ permisos_custom_json: permisosParsed, permisos: permisosParsed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/users/:id/permisos', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { grupo_id, departamento_id, permisos_custom_json, permisos } = req.body;
    const objetoPermisos = permisos_custom_json || permisos || req.body;

    const jsonStr = objetoPermisos
      ? (typeof objetoPermisos === 'object' ? JSON.stringify(objetoPermisos) : String(objetoPermisos))
      : null;

    const userTarget = dbAuditoria.prepare('SELECT username, nombre_completo FROM usuarios_app WHERE id = ?').get(id);
    if (!userTarget) return res.status(404).json({ error: 'Usuario no encontrado.' });

    dbAuditoria.prepare(`
      UPDATE usuarios_app 
      SET grupo_id = COALESCE(?, grupo_id), 
          departamento_id = COALESCE(?, departamento_id), 
          permisos_custom_json = ? 
      WHERE id = ?
    `).run(grupo_id || null, departamento_id || null, jsonStr, id);

    const clientInfo = getClientInfo(req);
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'PERMISOS_CUSTOM', `Actualizó matriz de permisos de ${userTarget.nombre_completo || userTarget.username}`, clientInfo.ip);

    res.json({ success: true, message: 'Permisos actualizados correctamente.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/users/:id/rol', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const rolRecibido = req.body.rol || req.body.nuevoRol || req.body.rolBD;
    if (!rolRecibido) return res.status(400).json({ error: 'Debes indicar el nuevo rol.' });

    let rolBD = String(rolRecibido).toUpperCase().trim();
    if (rolBD === 'TEC') rolBD = 'ANALISTA';
    if (rolBD === 'USER') rolBD = 'AUDITOR';

    const userTarget = dbAuditoria.prepare('SELECT username FROM usuarios_app WHERE id = ?').get(id);
    if (!userTarget) return res.status(404).json({ error: 'Usuario no encontrado' });

    dbAuditoria.prepare('UPDATE usuarios_app SET rol = ? WHERE id = ?').run(rolBD, id);
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'CAMBIAR_ROL', `Cambió el rol de ${userTarget.username} a ${rolBD}`, req.ip);

    res.json({ success: true, message: `Rol actualizado a ${rolBD}.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/auth/users/:id', requerirPermisoEscritura, async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { nombre_completo, email_corporativo, username, password, rol, nuevoRol, rolFrontend } = req.body;
    const rawRol = (rol || nuevoRol || rolFrontend || '').toString().toUpperCase().trim();

    let rolFinalBD = 'ANALISTA';
    if (rawRol.includes('ADMIN')) rolFinalBD = 'ADMIN';
    else if (rawRol.includes('USER') || rawRol.includes('CONSULTA') || rawRol.includes('AUDITOR')) rolFinalBD = 'AUDITOR';

    const userActual = dbAuditoria.prepare('SELECT * FROM usuarios_app WHERE id = ?').get(userId);
    if (!userActual) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const valNombre = nombre_completo ? nombre_completo.trim() : userActual.nombre_completo;
    const valEmail = email_corporativo ? email_corporativo.trim() : userActual.email_corporativo;
    const valUser = username ? username.trim().toLowerCase() : userActual.username;

    if (password && password.trim() !== '') {
      const hash = await bcrypt.hash(password.trim(), 10);
      dbAuditoria.prepare(`
        UPDATE usuarios_app 
        SET nombre_completo = ?, email_corporativo = ?, username = ?, password_hash = ?, rol = ?,
            permisos_custom_json = CASE WHEN ? = 'ADMIN' THEN NULL ELSE permisos_custom_json END
        WHERE id = ?
      `).run(valNombre, valEmail, valUser, hash, rolFinalBD, rolFinalBD, userId);
    } else {
      dbAuditoria.prepare(`
        UPDATE usuarios_app 
        SET nombre_completo = ?, email_corporativo = ?, username = ?, rol = ?,
            permisos_custom_json = CASE WHEN ? = 'ADMIN' THEN NULL ELSE permisos_custom_json END
        WHERE id = ?
      `).run(valNombre, valEmail, valUser, rolFinalBD, rolFinalBD, userId);
    }

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'EDITAR', `Actualizó usuario ${valUser}`, req.ip);
    res.json({ success: true, message: `Usuario actualizado con rol ${rolFinalBD}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/auth/users/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const userTarget = dbAuditoria.prepare('SELECT username FROM usuarios_app WHERE id = ?').get(id);
    dbAuditoria.prepare('DELETE FROM usuarios_app WHERE id = ?').run(id);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS_APP', 'ELIMINAR', `Eliminó cuenta ${userTarget ? userTarget.username : id}`, req.ip);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ===================================================================
// AUDITORÍA Y TRAZABILIDAD
// ===================================================================
app.get('/api/hardware/:id/trazabilidad', (req, res) => {
  try {
    const historial = dbAuditoria.prepare('SELECT * FROM historial_activos WHERE hardware_id = ? ORDER BY id DESC').all(req.params.id);
    res.json(historial);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/logs/sistema', (req, res) => {
  try {
    const { categoria, subcategoria, modulo, accion, usuario_nombre_snapshot, usuario_nombre, detalles, descripcion } = req.body;
    const clientInfo = getClientInfo(req);

    const candidatos = [
      usuario_nombre_snapshot,
      usuario_nombre,
      req.headers['x-user-name'],
      req.currentUserName,
      req.user?.username
    ];

    const usrName = candidatos.find(val =>
      val && typeof val === 'string' && val.trim() !== '' && val !== 'undefined' && val !== 'null'
    ) || 'Sistema';

    let detallesFinal = 'Sin detalles';
    if (typeof detalles === 'object') detallesFinal = JSON.stringify(detalles);
    else if (detalles) detallesFinal = String(detalles);
    else if (descripcion) detallesFinal = String(descripcion);

    const info = dbAuditoria.prepare(`
      INSERT INTO logs_sistema (usuario_nombre, rol, modulo, accion, descripcion, ip_address, fecha_hora)
      VALUES (?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
    `).run(
      usrName,
      req.currentUserRol || 'ADMIN',
      String(categoria || modulo || 'UI_FRONTEND'),
      String(subcategoria || accion || 'EVENTO_UI'),
      String(descripcion || detallesFinal || 'Registro de sistema'),
      clientInfo.ip
    );

    res.json({ id: info.lastInsertRowid, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/logs/bitacora', (req, res) => {
  try {
    const { hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion, evidencias_json } = req.body;
    const evidenciasStr = typeof evidencias_json === 'object' ? JSON.stringify(evidencias_json) : evidencias_json;

    const info = dbAuditoria.prepare(`
      INSERT INTO bitacora_hardware 
      (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion, evidencias_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      hardware_id, hardware_codigo_snapshot, evento_tipo,
      origen_texto, destino_texto, ejecutado_por_nombre || req.currentUserName,
      motivo_observacion, evidenciasStr
    );

    res.json({ id: info.lastInsertRowid, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/bitacora/:hardware_id', (req, res) => {
  try {
    const rows = dbAuditoria.prepare(`SELECT * FROM bitacora_hardware WHERE hardware_id = ? ORDER BY created_at DESC`).all(req.params.hardware_id);
    res.json(rows.map(r => ({ ...r, evidencias_json: r.evidencias_json ? JSON.parse(r.evidencias_json) : null })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/sistema', (req, res) => {
  try {
    const { categoria, subcategoria, fecha, page = 1, limit = 12 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 12);

    let rows = dbAuditoria.prepare(`SELECT * FROM logs_sistema ORDER BY id DESC`).all();

    if (categoria && categoria !== 'TODAS') {
      const catArray = categoria.split(',').map(c => c.trim().toUpperCase());
      rows = rows.filter(log => catArray.includes((log.categoria || log.modulo || '').toString().toUpperCase()));
    }

    if (subcategoria && subcategoria !== 'TODAS') {
      const targetSub = subcategoria.trim().toUpperCase();
      rows = rows.filter(log => (log.subcategoria || log.accion || '').toString().toUpperCase() === targetSub);
    }

    if (fecha) {
      rows = rows.filter(log => {
        const valFecha = log.created_at || log.fecha_hora;
        if (!valFecha) return false;
        const dateObj = new Date(valFecha);
        return !isNaN(dateObj.getTime()) && dateObj.toISOString().split('T')[0] === fecha;
      });
    }

    const totalLogs = rows.length;
    const totalPages = Math.ceil(totalLogs / limitNum) || 1;
    const offset = (pageNum - 1) * limitNum;

    res.json({
      logs: rows.slice(offset, offset + limitNum),
      pagination: { totalLogs, totalPages, currentPage: pageNum, limit: limitNum }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/logs/sistema/purgar-antiguos', requerirPermisoEscritura, (req, res) => {
  try {
    const info = dbAuditoria.prepare(`DELETE FROM logs_sistema WHERE created_at < DATE('now', '-90 days')`).run();
    res.json({ success: true, eliminados: info.changes, message: `Se eliminaron ${info.changes} registros antiguos (+90 días).` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs/inventario', (req, res) => {
  try {
    const { accion, fecha, page = 1, limit = 12 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 12);

    let rows = dbAuditoria.prepare(`SELECT * FROM bitacora_inventario ORDER BY id DESC`).all();

    if (accion && accion !== 'TODAS') {
      const targetAccion = accion.trim().toUpperCase();
      rows = rows.filter(log => (log.accion || '').toString().toUpperCase() === targetAccion);
    }

    if (fecha) {
      rows = rows.filter(log => {
        if (!log.created_at) return false;
        const dateObj = new Date(log.created_at);
        return !isNaN(dateObj.getTime()) && dateObj.toISOString().split('T')[0] === fecha;
      });
    }

    const totalLogs = rows.length;
    const totalPages = Math.ceil(totalLogs / limitNum) || 1;
    const offset = (pageNum - 1) * limitNum;

    res.json({
      logs: rows.slice(offset, offset + limitNum),
      pagination: { totalLogs, totalPages, currentPage: pageNum, limit: limitNum }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// GESTIÓN Y FIRMA DE ACTAS DE ENTREGA
// ===================================================================
app.get('/api/inventario/activo/:identificador', (req, res) => {
  try {
    const term = req.params.identificador.trim().toLowerCase();
    const activo = dbInventario.prepare(`
      SELECT * FROM activos_hardware 
      WHERE LOWER(codigo_activo) = ? OR LOWER(serial) = ? OR id = ?
      LIMIT 1
    `).get(term, term, parseInt(term, 10) || 0);

    if (!activo) return res.status(404).json({ error: 'Activo no encontrado' });

    res.json({
      tipo: activo.tipo || 'Laptop',
      marca: activo.marca || '',
      modelo: activo.modelo || '',
      serial: activo.serial || activo.codigo_activo || '',
      iccid: activo.iccid || ''
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/actas', (req, res) => {
  try {
    const { tipo } = req.query;
    let query = "SELECT * FROM actas WHERE COALESCE(archivado, 0) = 0 ORDER BY id DESC";

    if (tipo === 'pendientes') {
      query = "SELECT * FROM actas WHERE COALESCE(archivado, 0) = 0 AND estado IN ('PENDIENTE_AMBAS', 'PENDIENTE_TECNOLOGIA', 'PENDIENTE_RECEPTOR') ORDER BY id DESC";
    } else if (tipo === 'activas') {
      query = "SELECT * FROM actas WHERE COALESCE(archivado, 0) = 0 AND estado = 'ACTIVA' ORDER BY id DESC";
    } else if (tipo === 'historico') {
      query = "SELECT * FROM actas WHERE archivado = 1 ORDER BY id DESC";
    }

    res.json(dbInventario.prepare(query).all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/actas/crear', requerirPermisoEscritura, (req, res) => {
  try {
    const datos = req.body;
    const countRow = dbInventario.prepare("SELECT COUNT(*) as count FROM actas").get();
    const numeroSecuencia = String(countRow.count + 1).padStart(4, '0');
    const codigo_acta = `ACT-${new Date().getFullYear()}-${numeroSecuencia}`;

    // Emisor dinámico enviado desde el frontend o tomado del usuario en sesión
    const emisorNombre = (datos.emisor_nombre || req.currentUserName || 'RESPONSABLE IT').toUpperCase();
    const emisorCI = datos.emisor_ci || 'N/A';
    const emisorCargo = (datos.emisor_cargo || 'ESPECIALISTA IT').toUpperCase();

    const tieneFirmaReceptor = Boolean(datos.firma_receptor_b64 && datos.firma_receptor_b64.length > 50);
    const tieneFirmaEmisor = Boolean(datos.firma_emisor_b64 && datos.firma_emisor_b64.length > 50);

    let estadoInicial = 'PENDIENTE_AMBAS';
    if (tieneFirmaReceptor && tieneFirmaEmisor) estadoInicial = 'ACTIVA';
    else if (tieneFirmaReceptor && !tieneFirmaEmisor) estadoInicial = 'PENDIENTE_TECNOLOGIA';
    else if (!tieneFirmaReceptor && tieneFirmaEmisor) estadoInicial = 'PENDIENTE_RECEPTOR';

    dbInventario.prepare(`
      INSERT INTO actas (
        codigo_acta, nombre_emisor, ci_emisor, cargo_emisor,
        nombre_receptor, ci_receptor, depto_receptor, cargo_receptor,
        tipo_equipo, detalles_tecnicos, datos_json, firma_emisor_b64, firma_receptor_b64, estado
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      codigo_acta, emisorNombre, emisorCI, emisorCargo,
      datos.nombre, datos.ci, datos.depto, datos.cargo,
      datos.tipo_equipo || 'DISPOSITIVOS Y EQUIPOS ELECTRÓNICOS',
      datos.detalles_tecnicos || '', JSON.stringify(datos),
      datos.firma_emisor_b64 || null, datos.firma_receptor_b64 || null, estadoInicial
    );

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'ACTAS', 'CREAR', `Generó acta ${codigo_acta} para ${datos.nombre}`, req.ip);
    res.json({ success: true, codigo_acta, estado: estadoInicial });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/actas/:id/firmar', (req, res) => {
  try {
    const { id } = req.params;
    const { firma_emisor_b64, firma_receptor_b64, fecha_firmado } = req.body;

    const actaActual = dbInventario.prepare("SELECT * FROM actas WHERE id = ?").get(id);
    if (!actaActual) return res.status(404).json({ error: "Acta no encontrada" });

    const firmaEmisorFinal = firma_emisor_b64 || actaActual.firma_emisor_b64 || null;
    const firmaReceptorFinal = firma_receptor_b64 || actaActual.firma_receptor_b64 || null;

    const tieneEmisor = Boolean(firmaEmisorFinal && firmaEmisorFinal.length > 50);
    const tieneReceptor = Boolean(firmaReceptorFinal && firmaReceptorFinal.length > 50);

    let nuevoEstado = 'PENDIENTE_AMBAS';
    if (tieneEmisor && tieneReceptor) nuevoEstado = 'ACTIVA';
    else if (tieneEmisor && !tieneReceptor) nuevoEstado = 'PENDIENTE_RECEPTOR';
    else if (!tieneEmisor && tieneReceptor) nuevoEstado = 'PENDIENTE_TECNOLOGIA';

    dbInventario.prepare(`
      UPDATE actas 
      SET firma_emisor_b64 = ?,
          firma_receptor_b64 = ?,
          estado = ?,
          fecha_firmado = COALESCE(?, fecha_firmado, CURRENT_TIMESTAMP)
      WHERE id = ?
    `).run(firmaEmisorFinal, firmaReceptorFinal, nuevoEstado, fecha_firmado || null, id);

    res.json({ success: true, estado: nuevoEstado });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/actas/:id/archivar', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const acta = dbInventario.prepare("SELECT codigo_acta FROM actas WHERE id = ?").get(id);
    if (!acta) return res.status(404).json({ error: "Acta no encontrada" });

    dbInventario.prepare("UPDATE actas SET archivado = 1, estado = 'HISTORICO' WHERE id = ?").run(id);
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'ACTAS', 'ARCHIVAR', `Movió el acta ${acta.codigo_acta} al histórico`, req.ip);

    res.json({ success: true, message: "Acta movida al histórico con éxito." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// PAPELERA / ARCHIVO DE RETENCIÓN
// ===================================================================
app.get('/api/papelera', (req, res) => {
  try {
    const equiposBaja = dbInventario.prepare(`
      SELECT id, codigo_activo, tipo, marca, modelo, serial, fecha_baja, 'HARDWARE' as categoria_papelera
      FROM activos_hardware WHERE estado = 'Baja' ORDER BY fecha_baja DESC
    `).all();

    const usuariosEgreso = dbInventario.prepare(`
      SELECT id, nombre_completo, sam_account_name, cargo, fecha_egreso, 'USUARIO' as categoria_papelera
      FROM usuarios WHERE activo = 0 ORDER BY fecha_egreso DESC
    `).all();

    res.json({ hardware: equiposBaja, usuarios: usuariosEgreso });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/papelera/restaurar', requerirPermisoEscritura, (req, res) => {
  try {
    const { id, tipo, ejecutado_por } = req.body;
    const currentUser = ejecutado_por || req.currentUserName;

    if (tipo === 'HARDWARE') {
      const hw = dbInventario.prepare(`SELECT codigo_activo FROM activos_hardware WHERE id = ?`).get(id);
      dbInventario.prepare(`UPDATE activos_hardware SET estado = 'En Stock', fecha_baja = NULL WHERE id = ?`).run(id);

      dbAuditoria.prepare(`
        INSERT INTO bitacora_hardware 
        (hardware_id, hardware_codigo_snapshot, evento_tipo, origen_texto, destino_texto, ejecutado_por_nombre, motivo_observacion)
        VALUES (?, ?, 'INGRESO', 'Papelera / Archivo', 'Almacén / Stock', ?, 'Equipo restaurado desde la Papelera')
      `).run(id, hw ? hw.codigo_activo : 'N/A', currentUser);

      registrarLogSistema(currentUser, req.currentUserRol, 'HARDWARE', 'RESTAURAR', `Restauró activo ${hw ? hw.codigo_activo : id} desde Papelera`, req.ip);
      registrarBitacoraInventario('STOCK_AJUSTE', 'HARDWARE', id, hw ? hw.codigo_activo : 'N/A', 'Restaurado desde Papelera', currentUser);
    } else if (tipo === 'USUARIO') {
      dbInventario.prepare(`UPDATE usuarios SET activo = 1, fecha_egreso = NULL WHERE id = ?`).run(id);
      registrarLogSistema(currentUser, req.currentUserRol, 'USUARIOS', 'RESTAURAR', `Reactivó usuario ID ${id} desde Papelera`, req.ip);
    }

    if (req.io) req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'RESTAURADO', id, ejecutado_por: currentUser });
    res.json({ success: true, message: 'Elemento restaurado con éxito' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================================
// DEPARTAMENTOS Y ZONAS
// ===================================================================
app.get('/api/departamentos', (req, res) => {
  try {
    res.json(dbInventario.prepare('SELECT * FROM departamentos ORDER BY id ASC').all());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/departamentos', requerirPermisoEscritura, (req, res) => {
  try {
    const { nombre, prefijo } = req.body;
    if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del departamento es obligatorio.' });

    const valPrefijo = prefijo && prefijo.trim() !== '' ? prefijo.trim().toUpperCase() : nombre.trim().substring(0, 3).toUpperCase();
    const result = dbInventario.prepare('INSERT INTO departamentos (nombre, prefijo) VALUES (?, ?)').run(nombre.trim(), valPrefijo);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'DEPARTAMENTOS', 'CREAR', `Creó departamento ${nombre.trim()}`, req.ip);
    res.json({ id: result.lastInsertRowid, nombre: nombre.trim(), prefijo: valPrefijo });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/departamentos/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, prefijo } = req.body;
    const dptoActual = dbInventario.prepare('SELECT * FROM departamentos WHERE id = ?').get(id);
    if (!dptoActual) return res.status(404).json({ error: 'Departamento no encontrado' });

    const valNombre = nombre ? nombre.trim() : dptoActual.nombre;
    const valPrefijo = prefijo !== undefined && prefijo.trim() !== '' ? prefijo.trim().toUpperCase() : dptoActual.prefijo;

    dbInventario.prepare('UPDATE departamentos SET nombre = ?, prefijo = ? WHERE id = ?').run(valNombre, valPrefijo, id);
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'DEPARTAMENTOS', 'EDITAR', `Actualizó departamento ${valNombre}`, req.ip);
    res.json({ success: true, message: 'Departamento actualizado' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/departamentos/:id/posicion', requerirPermisoEscritura, (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    dbInventario.prepare('UPDATE departamentos SET x = ?, y = ?, w = ?, h = ? WHERE id = ?').run(x, y, w || 15, h || 12, req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/departamentos/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    dbInventario.prepare('UPDATE usuarios SET departamento_id = NULL WHERE departamento_id = ?').run(id);
    dbInventario.prepare('UPDATE activos_hardware SET departamento_id = NULL WHERE departamento_id = ?').run(id);
    dbInventario.prepare('DELETE FROM departamentos_zonas WHERE departamento_id = ?').run(id);
    dbInventario.prepare('DELETE FROM departamentos WHERE id = ?').run(id);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'DEPARTAMENTOS', 'ELIMINAR', `Eliminó departamento ID ${id}`, req.ip);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/departamentos/zonas', (req, res) => {
  try {
    const deptosBase = dbInventario.prepare(`
      SELECT id, id as departamento_id, nombre as departamento_nombre, x, y, w, h, 0 as es_secundario
      FROM departamentos
    `).all().map(d => ({ ...d, uniqueId: `base-${d.id}` }));

    const zonasExtra = dbInventario.prepare(`
      SELECT z.id, z.departamento_id, d.nombre as departamento_nombre, z.x, z.y, z.w, z.h, 1 as es_secundario
      FROM departamentos_zonas z JOIN departamentos d ON z.departamento_id = d.id
    `).all().map(z => ({ ...z, uniqueId: `extra-${z.id}` }));

    res.json([...deptosBase, ...zonasExtra]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/departamentos/:id/zonas', requerirPermisoEscritura, (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    const result = dbInventario.prepare(`
      INSERT INTO departamentos_zonas (departamento_id, x, y, w, h) VALUES (?, ?, ?, ?, ?)
    `).run(req.params.id, x || 30, y || 30, w || 15, h || 12);
    res.json({ id: result.lastInsertRowid, success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/departamentos/zonas/:zonaId', requerirPermisoEscritura, (req, res) => {
  try {
    const { x, y, w, h } = req.body;
    dbInventario.prepare('UPDATE departamentos_zonas SET x = ?, y = ?, w = ?, h = ? WHERE id = ?').run(x, y, w, h, req.params.zonaId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/departamentos/zonas/:zonaId', requerirPermisoEscritura, (req, res) => {
  try {
    dbInventario.prepare('DELETE FROM departamentos_zonas WHERE id = ?').run(req.params.zonaId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ===================================================================
// DASHBOARD & MÉTRICAS
// ===================================================================
app.get('/api/dashboard/metrics', (req, res) => {
  try {
    const totalEquipos = dbInventario.prepare('SELECT COUNT(*) as count FROM activos_hardware').get().count;
    const hardwarePorTipo = dbInventario.prepare('SELECT tipo, COUNT(*) as cantidad FROM activos_hardware GROUP BY tipo').all();
    const puestosLibres = dbInventario.prepare("SELECT COUNT(*) as count FROM puestos_croquis WHERE estado = 'Disponible'").get().count;
    const puestosPorArea = dbInventario.prepare("SELECT piso_area, COUNT(*) as cantidad FROM puestos_croquis WHERE estado = 'Disponible' GROUP BY piso_area").all();
    const insumosBajoStockList = dbInventario.prepare('SELECT * FROM perifericos_consumibles WHERE stock_actual <= stock_minimo').all();
    const mantenimientoList = dbInventario.prepare(`
      SELECT h.*, u.nombre_completo as usuario_nombre FROM activos_hardware h 
      LEFT JOIN usuarios u ON h.usuario_id = u.id WHERE h.estado = 'En Mantenimiento'
    `).all();

    res.json({
      totalEquipos, hardwarePorTipo, puestosLibres, puestosPorArea,
      insumosBajoStockCount: insumosBajoStockList.length, insumosBajoStockList,
      mantenimientoCount: mantenimientoList.length, mantenimientoList
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ===================================================================
// HARDWARE Y TRAZABILIDAD
// ===================================================================
app.get('/api/hardware', (req, res) => {
  try {
    const hardware = dbInventario.prepare(`
      SELECT h.*, u.nombre_completo as usuario_nombre, d.nombre as departamento_nombre, p.codigo_puesto
      FROM activos_hardware h
      LEFT JOIN usuarios u ON h.usuario_id = u.id
      LEFT JOIN departamentos d ON h.departamento_id = d.id
      LEFT JOIN puestos_croquis p ON h.puesto_id = p.id
      ORDER BY h.id DESC
    `).all();
    res.json(hardware);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/hardware', requerirPermisoEscritura, (req, res) => {
  try {
    let {
      codigo_activo, tipo, marca, modelo, serial, hostname,
      ip_address, mac_address, especificaciones, observaciones, estado,
      puesto_id, usuario_id, departamento_id, cpu, ram, disco
    } = req.body;

    if (tipo === 'Líneas' || tipo === 'Línea') {
      const serialLimpio = normalizarNumeroLinea(serial);
      const sinCero = serialLimpio.startsWith('0') ? serialLimpio.slice(1) : serialLimpio;
      const conCero = serialLimpio.startsWith('0') ? serialLimpio : '0' + serialLimpio;

      const existe = dbInventario.prepare(`
        SELECT id, codigo_activo FROM activos_hardware 
        WHERE tipo IN ('Líneas', 'Línea') AND (serial = ? OR serial = ?)
      `).get(conCero, sinCero);

      if (existe) {
        return res.status(400).json({ error: `La línea telefónica ${serialLimpio} ya está registrada bajo el activo ${existe.codigo_activo}.` });
      }
      serial = conCero;
    }

    if (!codigo_activo || codigo_activo.startsWith('INV-HW-')) {
      codigo_activo = generarCodigoActivo(tipo);
    }

    const fechaBaja = estado === 'Baja' ? new Date().toISOString() : null;

    const result = dbInventario.prepare(`
      INSERT INTO activos_hardware (
        codigo_activo, tipo, marca, modelo, serial, hostname, 
        ip_address, mac_address, especificaciones, observaciones, estado, 
        puesto_id, usuario_id, departamento_id, fecha_baja, cpu, ram, disco
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      codigo_activo, tipo || 'Desconocido', marca || 'Genérico', modelo || 'Genérico',
      serial || null, hostname || 'N/A', ip_address || 'DHCP', mac_address || 'N/A',
      especificaciones || null, observaciones || null, estado || 'En Stock',
      puesto_id || null, usuario_id || null, departamento_id || null, fechaBaja,
      cpu || null, ram || null, disco || null
    );

    if (puesto_id && estado === 'Asignado') {
      dbInventario.prepare("UPDATE puestos_croquis SET estado = 'Ocupado', usuario_id = ? WHERE id = ?").run(usuario_id || null, puesto_id);
    }

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'HARDWARE', 'CREAR', `Registró activo ${codigo_activo} (${tipo})`, req.ip);
    registrarBitacoraInventario('CREAR', 'HARDWARE', result.lastInsertRowid, codigo_activo, `Creado ${tipo} (${marca} ${modelo})`, usuarioEjecutor);
    registrarTrazabilidadActivo(result.lastInsertRowid, codigo_activo, 'INGRESO', null, null, usuarioEjecutor, 'Ingreso inicial de equipo al inventario');

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_CREADO', codigo_activo, ejecutor: usuarioEjecutor });
    }

    res.json({ id: result.lastInsertRowid, codigo_activo, message: 'Activo guardado exitosamente' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/hardware/lote', requerirPermisoEscritura, (req, res) => {
  try {
    const { items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Datos de lote inválidos o vacíos.' });
    }

    const config = dbInventario.prepare('SELECT ubicacion_stock_default FROM configuracion_empresa WHERE id = 1').get();
    const ubicacionDefault = config?.ubicacion_stock_default || 'Almacén Principal';

    const stmt = dbInventario.prepare(`
      INSERT INTO activos_hardware (
        codigo_activo, tipo, marca, modelo, serial, 
        estado, ubicacion, especificaciones, observaciones, fecha_baja, cpu, ram, disco
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = dbInventario.transaction((equipos) => {
      for (const eq of equipos) {
        const fechaBaja = eq.estado === 'Baja' ? new Date().toISOString() : null;
        const codigo = eq.codigo_activo || generarCodigoActivo(eq.tipo);
        stmt.run(
          codigo, eq.tipo || 'Desconocido', eq.marca || 'Genérico',
          eq.modelo || 'Genérico', eq.serial || null, eq.estado || 'En Stock',
          eq.ubicacion || ubicacionDefault, eq.especificaciones || null,
          eq.observaciones || null, fechaBaja, eq.cpu || null, eq.ram || null, eq.disco || null
        );
      }
    });

    insertMany(items);
    const usuarioEjecutor = req.currentUserName;

    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'HARDWARE', 'CREAR_LOTE', `Registró lote de ${items.length} activos`, req.ip);
    registrarBitacoraInventario('CREAR', 'HARDWARE', null, 'LOTE', `Carga masiva de ${items.length} activos`, usuarioEjecutor);

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_LOTE', cantidad: items.length, ejecutor: usuarioEjecutor });
    }

    return res.json({ success: true, message: `Se insertaron ${items.length} equipos exitosamente.` });
  } catch (error) {
    return res.status(500).json({ error: "Error de BD al procesar el lote: " + error.message });
  }
});

app.put('/api/hardware/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    let {
      marca, modelo, serial, mac_address, hostname,
      ip_address, especificaciones, observaciones, estado,
      ubicacion, ubicacion_deposito, usuario_id, departamento_id, puesto_id, cpu, ram, disco
    } = req.body;

    const hwPrevio = dbInventario.prepare('SELECT * FROM activos_hardware WHERE id = ?').get(id);

    if (hwPrevio && (hwPrevio.tipo === 'Líneas' || hwPrevio.tipo === 'Línea')) {
      const serialLimpio = normalizarNumeroLinea(serial);
      const conCero = serialLimpio.startsWith('0') ? serialLimpio : '0' + serialLimpio;
      const existe = dbInventario.prepare(`
        SELECT id, codigo_activo FROM activos_hardware 
        WHERE tipo IN ('Líneas', 'Línea') AND serial = ? AND id != ?
      `).get(conCero, id);

      if (existe) {
        return res.status(400).json({ error: `La línea telefónica ${serialLimpio} ya está registrada bajo otro activo (${existe.codigo_activo}).` });
      }
      serial = conCero;
    }

    const config = dbInventario.prepare('SELECT ubicacion_stock_default FROM configuracion_empresa WHERE id = 1').get();
    const ubicacionDefault = config?.ubicacion_stock_default || 'Almacén Principal';
    const ubicacionFinal = estado === 'En Stock' ? (ubicacion || ubicacion_deposito || ubicacionDefault) : null;

    if (estado === 'En Stock' || (!usuario_id && !puesto_id && !departamento_id)) {
      usuario_id = null;
      departamento_id = null;
      puesto_id = null;
      estado = 'En Stock';
    } else if (usuario_id || puesto_id || departamento_id) {
      estado = 'Asignado';
    }

    const fechaBajaSQL = estado === 'Baja' ? "COALESCE(fecha_baja, CURRENT_TIMESTAMP)" : "NULL";

    dbInventario.prepare(`
      UPDATE activos_hardware 
      SET marca = ?, modelo = ?, serial = ?, mac_address = ?, hostname = ?, ip_address = ?, 
          especificaciones = ?, observaciones = ?, estado = ?, ubicacion = ?, ubicacion_deposito = ?, 
          usuario_id = ?, departamento_id = ?, puesto_id = ?, fecha_baja = ${fechaBajaSQL},
          cpu = COALESCE(?, cpu), ram = COALESCE(?, ram), disco = COALESCE(?, disco)
      WHERE id = ?
    `).run(
      marca || '', modelo || '', serial || 'N/A', mac_address || 'N/A', hostname || 'N/A',
      ip_address || 'DHCP', especificaciones || '', observaciones || '', estado,
      ubicacionFinal, ubicacionFinal, usuario_id, departamento_id, puesto_id,
      cpu !== undefined ? cpu : null, ram !== undefined ? ram : null, disco !== undefined ? disco : null, id
    );

    dbInventario.prepare(`DELETE FROM hardware_usuarios WHERE hardware_id = ?`).run(id);
    if (usuario_id) {
      dbInventario.prepare(`
        INSERT INTO hardware_usuarios (hardware_id, usuario_id, turno_asignado)
        VALUES (?, ?, 'Diurno')
      `).run(id, usuario_id);
    }

    const usuarioEjecutor = req.currentUserName;
    const tag = hwPrevio ? hwPrevio.codigo_activo : `ID-${id}`;

    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'HARDWARE', 'EDITAR', `Actualizó activo ${tag}`, req.ip);
    registrarBitacoraInventario('EDITAR', 'HARDWARE', id, tag, `Modificó activo ${tag}`, usuarioEjecutor);

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_EDITADO', id, ejecutor: usuarioEjecutor });
    }

    res.json({ success: true, message: 'Hardware y ubicaciones sincronizados correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/hardware/:id/estado', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { nuevoEstado, usuario_id, puesto_id } = req.body;

    const equipo = dbInventario.prepare('SELECT * FROM activos_hardware WHERE id = ?').get(id);
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });

    const codigoInmutable = equipo.codigo_activo;
    const fechaBajaSQL = nuevoEstado === 'Baja' ? "COALESCE(fecha_baja, CURRENT_TIMESTAMP)" : "NULL";

    dbInventario.prepare(`
      UPDATE activos_hardware SET estado = ?, usuario_id = ?, puesto_id = ?, fecha_baja = ${fechaBajaSQL} WHERE id = ?
    `).run(nuevoEstado, usuario_id || null, puesto_id || null, id);

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'HARDWARE', 'CAMBIO_ESTADO', `Equipo ${codigoInmutable} pasó a ${nuevoEstado}`, req.ip);
    registrarBitacoraInventario('EDITAR', 'HARDWARE', id, codigoInmutable, `Cambió estado a ${nuevoEstado}`, usuarioEjecutor);

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'ESTADO_CAMBIADO', id, nuevoEstado, ejecutor: usuarioEjecutor });
    }

    res.json({ success: true, nuevoCodigo: codigoInmutable });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/hardware/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const hwPrevio = dbInventario.prepare('SELECT codigo_activo FROM activos_hardware WHERE id = ?').get(id);
    const tag = hwPrevio ? hwPrevio.codigo_activo : `ID-${id}`;

    dbInventario.prepare('DELETE FROM activos_hardware WHERE id = ?').run(id);

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'HARDWARE', 'ELIMINAR', `Eliminó el activo ${tag}`, req.ip);
    registrarBitacoraInventario('ELIMINAR', 'HARDWARE', id, tag, `Eliminó el activo del sistema`, usuarioEjecutor);

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'HARDWARE_ELIMINADO', id, ejecutor: usuarioEjecutor });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ===================================================================
// CONSUMIBLES Y LICENCIAS
// ===================================================================
app.get('/api/consumibles', (req, res) => {
  try {
    res.json(dbInventario.prepare('SELECT * FROM perifericos_consumibles ORDER BY categoria, id DESC').all());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/consumibles', requerirPermisoEscritura, (req, res) => {
  try {
    const { id, nombre, categoria, stock_actual, stock_minimo, ubicacion_deposito } = req.body;
    const usuarioEjecutor = req.currentUserName;

    if (id) {
      dbInventario.prepare(`
        UPDATE perifericos_consumibles 
        SET nombre = ?, categoria = ?, stock_actual = ?, stock_minimo = ?, ubicacion_deposito = ? WHERE id = ?
      `).run(nombre, categoria, Number(stock_actual), Number(stock_minimo), ubicacion_deposito, id);

      registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CONSUMIBLES', 'EDITAR', `Actualizó insumo ${nombre}`, req.ip);
      registrarBitacoraInventario('EDITAR', 'CONSUMIBLE', id, nombre, `Actualizado stock: ${stock_actual}`, usuarioEjecutor);
    } else {
      const info = dbInventario.prepare(`
        INSERT INTO perifericos_consumibles (nombre, categoria, stock_actual, stock_minimo, ubicacion_deposito)
        VALUES (?, ?, ?, ?, ?)
      `).run(nombre, categoria, Number(stock_actual), Number(stock_minimo), ubicacion_deposito);

      registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CONSUMIBLES', 'CREAR', `Creó insumo ${nombre}`, req.ip);
      registrarBitacoraInventario('CREAR', 'CONSUMIBLE', info.lastInsertRowid, nombre, `Registrado con stock inicial de ${stock_actual}`, usuarioEjecutor);
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/consumibles/:id/stock', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { delta } = req.body;

    const current = dbInventario.prepare('SELECT stock_actual, nombre FROM perifericos_consumibles WHERE id = ?').get(id);
    if (!current) return res.status(404).json({ error: 'Ítem no encontrado' });

    const newStock = Math.max(0, current.stock_actual + delta);
    dbInventario.prepare('UPDATE perifericos_consumibles SET stock_actual = ? WHERE id = ?').run(newStock, id);

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CONSUMIBLES', 'AJUSTE_STOCK', `Ajustó stock de ${current.nombre} (${delta > 0 ? '+' : ''}${delta})`, req.ip);
    registrarBitacoraInventario('STOCK_AJUSTE', 'CONSUMIBLE', id, current.nombre, `Nuevo stock: ${newStock}`, usuarioEjecutor);

    res.json({ id, stock_actual: newStock });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/consumibles/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const current = dbInventario.prepare('SELECT nombre FROM perifericos_consumibles WHERE id = ?').get(req.params.id);
    dbInventario.prepare('DELETE FROM perifericos_consumibles WHERE id = ?').run(req.params.id);

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CONSUMIBLES', 'ELIMINAR', `Eliminó insumo ${current ? current.nombre : req.params.id}`, req.ip);
    registrarBitacoraInventario('ELIMINAR', 'CONSUMIBLE', req.params.id, current ? current.nombre : 'N/A', `Insumo eliminado`, usuarioEjecutor);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/licencias', (req, res) => {
  try {
    res.json(dbInventario.prepare('SELECT * FROM licencias_software ORDER BY id DESC').all());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ===================================================================
// CROQUIS, PUESTOS Y MUEBLES
// ===================================================================
app.get('/api/croquis', (req, res) => {
  try {
    const puestos = dbInventario.prepare(`
      SELECT 
        p.id, p.codigo_puesto, p.x, p.y, p.piso_area, p.punto_red,
        h.id AS hardware_id, h.codigo_activo, h.modelo AS hardware_modelo,
        h.serial AS hardware_serial, h.hostname, h.ip_address
      FROM puestos_croquis p
      LEFT JOIN activos_hardware h ON h.puesto_id = p.id
      GROUP BY p.id
    `).all();

    const stmtUsuariosPuesto = dbInventario.prepare(`
      SELECT DISTINCT u.id, u.nombre_completo, u.sam_account_name
      FROM usuarios u
      WHERE u.id IN (
        SELECT usuario_id FROM activos_hardware WHERE puesto_id = ? AND usuario_id IS NOT NULL
        UNION
        SELECT hu.usuario_id FROM hardware_usuarios hu JOIN activos_hardware ah ON hu.hardware_id = ah.id WHERE ah.puesto_id = ?
        UNION
        SELECT usuario_id FROM puestos_croquis WHERE id = ? AND usuario_id IS NOT NULL
      )
      AND u.activo = 1
    `);

    const puestosConUsuarios = puestos.map(p => {
      const usuariosList = stmtUsuariosPuesto.all(p.id, p.id, p.id);
      return {
        ...p,
        usuario_nombre: usuariosList.length > 0 ? usuariosList[0].nombre_completo : null,
        usuario_id: usuariosList.length > 0 ? usuariosList[0].id : null,
        usuariosList,
        hardware_count: p.hardware_id ? 1 : 0
      };
    });

    res.json(puestosConUsuarios);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/croquis/disponibilidad-departamento', (req, res) => {
  try {
    const stats = dbInventario.prepare(`
      SELECT 
        d.id, d.nombre, COALESCE(d.prefijo, UPPER(SUBSTR(d.nombre, 1, 3))) AS prefijo,
        (
          SELECT COUNT(*) FROM puestos_croquis p
          WHERE p.codigo_puesto LIKE d.prefijo || '-%' OR LOWER(p.piso_area) LIKE '%' || LOWER(d.nombre) || '%'
        ) AS total,
        (
          SELECT COUNT(*) FROM puestos_croquis p LEFT JOIN activos_hardware h ON p.id = h.puesto_id
          WHERE (p.codigo_puesto LIKE d.prefijo || '-%' OR LOWER(p.piso_area) LIKE '%' || LOWER(d.nombre) || '%')
            AND p.usuario_id IS NULL AND h.id IS NULL
        ) AS libres,
        (
          SELECT COUNT(*) FROM puestos_croquis p LEFT JOIN activos_hardware h ON p.id = h.puesto_id
          WHERE (p.codigo_puesto LIKE d.prefijo || '-%' OR LOWER(p.piso_area) LIKE '%' || LOWER(d.nombre) || '%')
            AND (p.usuario_id IS NOT NULL OR h.id IS NOT NULL)
        ) AS ocupados
      FROM departamentos d ORDER BY d.nombre ASC
    `).all();

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/croquis/puesto/:id/detalle', (req, res) => {
  try {
    const { id } = req.params;
    const puesto = dbInventario.prepare(`
      SELECT p.*, u.nombre_completo as usuario_nombre
      FROM puestos_croquis p LEFT JOIN usuarios u ON p.usuario_id = u.id WHERE p.id = ?
    `).get(id);

    if (!puesto) return res.status(404).json({ error: 'Puesto no encontrado' });

    const hardware = dbInventario.prepare(`
      SELECT id, codigo_activo, tipo, marca, modelo, serial, estado 
      FROM activos_hardware WHERE puesto_id = ? AND estado = 'Asignado'
    `).all(id);

    const pcPrincipal = hardware.find(h => h.tipo === 'Desktop' || h.tipo === 'Laptop') || null;

    const usuarios = dbInventario.prepare(`
      SELECT DISTINCT u.id, u.nombre_completo, COALESCE(u.turno, 'Diurno') as turno
      FROM (
        SELECT hu.usuario_id FROM hardware_usuarios hu JOIN activos_hardware ah ON hu.hardware_id = ah.id WHERE ah.puesto_id = ?
        UNION
        SELECT usuario_id FROM puestos_croquis WHERE id = ? AND usuario_id IS NOT NULL
      ) rel JOIN usuarios u ON rel.usuario_id = u.id
    `).all(id, id);

    res.json({ puesto, pcPrincipal, hardware, usuarios });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/croquis/puesto', requerirPermisoEscritura, (req, res) => {
  const { codigo_puesto, x, y, piso_area, punto_red } = req.body;
  try {
    const numX = parseFloat(x) || 0;
    const numY = parseFloat(y) || 0;
    const pRedLimpio = (punto_red && punto_red.trim() !== 'N/A') ? punto_red.trim() : null;
    let codigoFinal = codigo_puesto ? codigo_puesto.trim() : 'PT-01';

    const existe = dbInventario.prepare('SELECT id FROM puestos_croquis WHERE codigo_puesto = ?').get(codigoFinal);
    if (existe) {
      const total = dbInventario.prepare('SELECT COUNT(*) as count FROM puestos_croquis').get().count;
      let contador = total + 1;
      do {
        codigoFinal = `PT-${String(contador).padStart(2, '0')}`;
        const check = dbInventario.prepare('SELECT id FROM puestos_croquis WHERE codigo_puesto = ?').get(codigoFinal);
        if (!check) break;
        contador++;
      } while (true);
    }

    const info = dbInventario.prepare(`
      INSERT INTO puestos_croquis (codigo_puesto, x, y, piso_area, punto_red, estado) VALUES (?, ?, ?, ?, ?, ?)
    `).run(codigoFinal, numX, numY, piso_area || 'Área General', pRedLimpio, 'Disponible');

    const usuarioEjecutor = req.currentUserName;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CROQUIS', 'CREAR_PUESTO', `Creó puesto ${codigoFinal}`, req.ip);
    registrarBitacoraInventario('CREAR', 'CROQUIS', info.lastInsertRowid, codigoFinal, `Puesto de trabajo creado`, usuarioEjecutor);

    res.json({ id: info.lastInsertRowid, codigo_puesto: codigoFinal, message: 'Puesto creado con éxito' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/puesto/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { codigo_puesto, punto_red, piso_area, usuario_id } = req.body;
    const pRedLimpio = (punto_red && punto_red.trim() !== 'N/A') ? punto_red.trim() : null;

    dbInventario.prepare(`
      UPDATE puestos_croquis SET codigo_puesto = ?, punto_red = ?, piso_area = ?, usuario_id = ? WHERE id = ?
    `).run(codigo_puesto.trim(), pRedLimpio, piso_area || 'Área General', usuario_id || null, id);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'CROQUIS', 'EDITAR_PUESTO', `Actualizó puesto ${codigo_puesto}`, req.ip);
    res.json({ success: true, message: 'Puesto actualizado correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/croquis/puesto/:id/posicion', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { x, y } = req.body;
    const puesto = dbInventario.prepare('SELECT codigo_puesto FROM puestos_croquis WHERE id = ?').get(id);
    const tag = puesto ? puesto.codigo_puesto : `ID-${id}`;

    dbInventario.prepare('UPDATE puestos_croquis SET x = ?, y = ? WHERE id = ?').run(x, y, id);

    const clientInfo = getClientInfo(req);
    const ejecutor = req.currentUserName;

    registrarLogSistema(ejecutor, req.currentUserRol, 'CROQUIS', 'MOVER_PUESTO', `Reubicó puesto ${tag} a (${x}%, ${y}%)`, clientInfo.ip);
    registrarBitacoraInventario('EDITAR', 'CROQUIS', id, tag, `Reubicó puesto a (${x}%, ${y}%)`, ejecutor);

    if (req.io) req.io.emit('croquis_actualizado', { tipo: 'MOVER_PUESTO', puestoId: id, x, y, ejecutor });
    res.json({ success: true, message: 'Posición actualizada correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/croquis/puesto/:id', requerirPermisoEscritura, (req, res) => {
  const { id } = req.params;
  try {
    const pActual = dbInventario.prepare('SELECT codigo_puesto FROM puestos_croquis WHERE id = ?').get(id);
    dbInventario.prepare('UPDATE activos_hardware SET puesto_id = NULL WHERE puesto_id = ?').run(id);
    const resultado = dbInventario.prepare('DELETE FROM puestos_croquis WHERE id = ?').run(id);

    if (resultado.changes === 0) return res.status(404).json({ error: 'El puesto no existe' });

    const usuarioEjecutor = req.currentUserName;
    const tag = pActual ? pActual.codigo_puesto : `ID-${id}`;
    registrarLogSistema(usuarioEjecutor, req.currentUserRol, 'CROQUIS', 'ELIMINAR_PUESTO', `Eliminó puesto ${tag}`, req.ip);
    registrarBitacoraInventario('ELIMINAR', 'CROQUIS', id, tag, `Puesto eliminado del mapa`, usuarioEjecutor);

    res.json({ success: true, message: 'Puesto eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/croquis/puesto/:puestoId/usuario/:usuarioId', requerirPermisoEscritura, (req, res) => {
  try {
    const pId = Number(req.params.puestoId);
    const uId = Number(req.params.usuarioId);

    dbInventario.prepare(`
      DELETE FROM hardware_usuarios 
      WHERE usuario_id = ? AND hardware_id IN (SELECT id FROM activos_hardware WHERE puesto_id = ?)
    `).run(uId, pId);

    dbInventario.prepare(`UPDATE activos_hardware SET usuario_id = NULL WHERE usuario_id = ? AND puesto_id = ?`).run(uId, pId);
    dbInventario.prepare(`UPDATE puestos_croquis SET usuario_id = NULL WHERE id = ? AND usuario_id = ?`).run(pId, uId);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'CROQUIS', 'LIBERAR_USUARIO', `Desvinculó usuario ID ${uId} del puesto ID ${pId}`, req.ip);
    res.json({ success: true, message: 'Usuario liberado del puesto correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/croquis/transferir-estacion', requerirPermisoEscritura, (req, res) => {
  const { origen_puesto_id, destino_puesto_id, hardware_ids = [], usuario_ids = [] } = req.body;
  const username = req.currentUserName;

  if (!origen_puesto_id || !destino_puesto_id) {
    return res.status(400).json({ error: 'Debes indicar un puesto de origen y un puesto de destino.' });
  }

  try {
    const ejecutarTransferencia = dbInventario.transaction(() => {
      if (Array.isArray(hardware_ids) && hardware_ids.length > 0) {
        const placeholdersHw = hardware_ids.map(() => '?').join(',');
        dbInventario.prepare(`UPDATE activos_hardware SET puesto_id = ? WHERE id IN (${placeholdersHw})`).run(Number(destino_puesto_id), ...hardware_ids.map(Number));
      }

      if (Array.isArray(usuario_ids) && usuario_ids.length > 0) {
        const placeholdersUs = usuario_ids.map(() => '?').join(',');
        dbInventario.prepare(`UPDATE activos_hardware SET puesto_id = ? WHERE usuario_id IN (${placeholdersUs}) AND puesto_id = ?`).run(Number(destino_puesto_id), ...usuario_ids.map(Number), Number(origen_puesto_id));
        dbInventario.prepare(`UPDATE puestos_croquis SET usuario_id = NULL WHERE id = ? AND usuario_id IN (${placeholdersUs})`).run(Number(origen_puesto_id), ...usuario_ids.map(Number));
        dbInventario.prepare(`UPDATE puestos_croquis SET usuario_id = ? WHERE id = ?`).run(Number(usuario_ids[0]), Number(destino_puesto_id));
      }

      registrarBitacoraInventario(
        'TRANSFERENCIA_ESTACION',
        'CROQUIS',
        Number(origen_puesto_id),
        `PUESTO-${origen_puesto_id}`,
        `Transferencia a puesto ID ${destino_puesto_id}. Activos: ${hardware_ids.length}, Usuarios: ${usuario_ids.length}`,
        username
      );
    });

    ejecutarTransferencia();
    if (req.io) req.io.emit('croquis_actualizado', { tipo: 'TRANSFERENCIA_COMPLETA', ejecutor: username });
    res.json({ ok: true, message: 'Estación transferida exitosamente.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Muebles y Plano SVG
app.get('/api/croquis/muebles', (req, res) => {
  try {
    res.json(dbInventario.prepare('SELECT * FROM croquis_muebles ORDER BY id ASC').all());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/croquis/muebles', requerirPermisoEscritura, (req, res) => {
  try {
    const { codigo, tipo, x, y, w, h, rotacion } = req.body;
    const info = dbInventario.prepare(`
      INSERT INTO croquis_muebles (codigo, tipo, x, y, w, h, rotacion) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(codigo || 'MESA-NUEVA', tipo || 'MESA_STANDARD', parseFloat(x) || 30.0, parseFloat(y) || 30.0, parseFloat(w) || 6.0, parseFloat(h) || 4.0, parseInt(rotacion, 10) || 0);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'CROQUIS', 'CREAR_MUEBLE', `Agregó mueble ${tipo} en (${x}%, ${y}%)`, req.ip);
    res.json({ id: info.lastInsertRowid, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/muebles/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { x, y, w, h, rotacion, tipo, codigo } = req.body;
    dbInventario.prepare(`
      UPDATE croquis_muebles
      SET x = COALESCE(?, x), y = COALESCE(?, y), w = COALESCE(?, w), h = COALESCE(?, h),
          rotacion = COALESCE(?, rotacion), tipo = COALESCE(?, tipo), codigo = COALESCE(?, codigo)
      WHERE id = ?
    `).run(x, y, w, h, rotacion, tipo, codigo, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/croquis/muebles/:id', requerirPermisoEscritura, (req, res) => {
  try {
    dbInventario.prepare('DELETE FROM croquis_muebles WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/croquis/actualizar-svg', requerirPermisoEscritura, (req, res) => {
  try {
    const { nuevoSvgXml, archivoSvg } = req.body;
    if (!nuevoSvgXml) return res.status(400).json({ error: "XML no proporcionado." });

    const config = dbInventario.prepare('SELECT plano_svg FROM configuracion_empresa WHERE id = 1').get();
    const nombreArchivo = path.basename(archivoSvg || config?.plano_svg || 'plano_base.svg');
    const svgPath = path.join(__dirname, 'public', nombreArchivo);

    fs.writeFileSync(svgPath, nuevoSvgXml, 'utf8');
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'CROQUIS', 'EDITAR_SVG', `Actualizó el plano SVG base (${nombreArchivo})`, req.ip);

    res.json({ success: true, message: `Archivo ${nombreArchivo} actualizado correctamente.` });
  } catch (err) {
    res.status(500).json({ error: "Error al escribir archivo SVG: " + err.message });
  }
});

// ===================================================================
// USUARIOS / COLABORADORES & FICHA 360
// ===================================================================
app.get('/api/usuarios', (req, res) => {
  try {
    const usuarios = dbInventario.prepare(`
      SELECT u.*, d.nombre as departamento_nombre FROM usuarios u LEFT JOIN departamentos d ON u.departamento_id = d.id ORDER BY u.nombre_completo ASC
    `).all();
    res.json(usuarios);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/usuarios', requerirPermisoEscritura, (req, res) => {
  try {
    const { nombre_completo, sam_account_name, cargo, departamento_id } = req.body;

    if (!nombre_completo || !sam_account_name) {
      return res.status(400).json({ error: 'Nombre completo y usuario de red son obligatorios.' });
    }

    const valSam = sam_account_name.trim().toLowerCase();
    const valNombre = nombre_completo.trim();

    const existente = dbInventario.prepare('SELECT id FROM usuarios WHERE sam_account_name = ?').get(valSam);
    if (existente) {
      return res.status(400).json({ error: `El nombre de usuario "${valSam}" ya se encuentra registrado.` });
    }

    const result = dbInventario.prepare(`
      INSERT INTO usuarios (nombre_completo, sam_account_name, cargo, departamento_id, activo)
      VALUES (?, ?, ?, ?, 1)
    `).run(valNombre, valSam, cargo ? cargo.trim() : null, departamento_id ? Number(departamento_id) : null);

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS', 'CREAR', `Creó el usuario ${valNombre} (${valSam})`, req.ip);
    res.json({ id: result.lastInsertRowid, success: true, message: 'Usuario guardado exitosamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/usuarios/bulk', requerirPermisoEscritura, (req, res) => {
  try {
    const { departamento_id, lineas } = req.body;
    if (!Array.isArray(lineas) || lineas.length === 0) {
      return res.status(400).json({ error: 'Líneas válidas requeridas' });
    }

    const insertStmt = dbInventario.prepare(`
      INSERT OR IGNORE INTO usuarios (nombre_completo, sam_account_name, cargo, departamento_id, activo)
      VALUES (?, ?, ?, ?, 1)
    `);

    let insertados = 0;
    const transaction = dbInventario.transaction((filas) => {
      for (const linea of filas) {
        if (!linea || !linea.trim()) continue;
        const partesLinea = linea.split(',');
        const nombre = partesLinea[0] ? partesLinea[0].trim() : '';
        const cargo = partesLinea[1] ? partesLinea[1].trim() : null;
        if (!nombre) continue;

        const partesNombre = nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, '').split(/\s+/);
        const sam = partesNombre.length >= 2 ? `${partesNombre[0]}.${partesNombre[1]}` : partesNombre[0];

        const resRun = insertStmt.run(nombre, sam, cargo, departamento_id ? Number(departamento_id) : null);
        if (resRun.changes > 0) insertados++;
      }
    });

    transaction(lineas);
    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS', 'CREAR_MASIVO', `Importó masivamente ${insertados} usuarios`, req.ip);
    res.json({ success: true, insertados, total: lineas.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/usuarios/:id', requerirPermisoEscritura, (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_completo, sam_account_name, cargo, departamento_id, activo, turno } = req.body;

    const userActual = dbInventario.prepare('SELECT sam_account_name FROM usuarios WHERE id = ?').get(id);
    if (!userActual) return res.status(404).json({ error: "Usuario no encontrado" });

    const valSam = (sam_account_name && sam_account_name.trim()) ? sam_account_name.trim().toLowerCase() : userActual.sam_account_name;
    const valActivo = activo !== undefined ? Number(activo) : 1;
    const fechaEgresoSQL = valActivo === 0 ? "COALESCE(fecha_egreso, CURRENT_TIMESTAMP)" : "NULL";

    dbInventario.prepare(`
      UPDATE usuarios 
      SET nombre_completo = ?, sam_account_name = ?, cargo = ?, departamento_id = ?, turno = ?, activo = ?, fecha_egreso = ${fechaEgresoSQL}
      WHERE id = ?
    `).run(
      nombre_completo ? nombre_completo.trim() : '',
      valSam,
      cargo ? cargo.trim() : null,
      departamento_id ? Number(departamento_id) : null,
      turno ? turno.trim() : 'Diurno',
      valActivo,
      id
    );

    if (turno) {
      dbInventario.prepare(`UPDATE hardware_usuarios SET turno_asignado = ? WHERE usuario_id = ?`).run(turno.trim(), id);
    }

    registrarLogSistema(req.currentUserName, req.currentUserRol, 'USUARIOS', 'EDITAR', `Actualizó datos de usuario ${nombre_completo || valSam}`, req.ip);

    if (req.io) {
      req.io.emit('INVENTARIO_ACTUALIZADO', { tipo: 'USUARIO_EDITADO', id: Number(id), nombre_completo, sam_account_name: valSam });
    }

    res.json({ success: true, message: "Usuario actualizado correctamente" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/usuarios/:id/360', (req, res) => {
  try {
    const { id } = req.params;
    const usuario = dbInventario.prepare(`
      SELECT u.*, d.nombre as departamento_nombre FROM usuarios u LEFT JOIN departamentos d ON u.departamento_id = d.id WHERE u.id = ?
    `).get(id);

    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const hardwareAsignado = dbInventario.prepare(`
      SELECT DISTINCT h.*, p.codigo_puesto, hu.turno_asignado as turno_relacion
      FROM activos_hardware h
      LEFT JOIN hardware_usuarios hu ON h.id = hu.hardware_id
      LEFT JOIN puestos_croquis p ON h.puesto_id = p.id
      WHERE hu.usuario_id = ? OR h.usuario_id = ?
      GROUP BY h.id
    `).all(id, id);

    let puestoAsignado = dbInventario.prepare('SELECT * FROM puestos_croquis WHERE usuario_id = ?').get(id);

    if (!puestoAsignado && hardwareAsignado.length > 0) {
      const hwConPuesto = hardwareAsignado.find(h => h.puesto_id);
      if (hwConPuesto) {
        puestoAsignado = dbInventario.prepare('SELECT * FROM puestos_croquis WHERE id = ?').get(hwConPuesto.puesto_id);
      }
    }

    res.json({ usuario, puestoAsignado: puestoAsignado || null, hardwareAsignado });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/hardware/:id/360', (req, res) => {
  try {
    const { id } = req.params;
    const hardware = dbInventario.prepare('SELECT * FROM activos_hardware WHERE id = ?').get(id);
    if (!hardware) return res.status(404).json({ error: 'Equipo no encontrado' });

    const puesto = hardware.puesto_id
      ? dbInventario.prepare('SELECT * FROM puestos_croquis WHERE id = ?').get(hardware.puesto_id)
      : null;

    let usuarios = dbInventario.prepare(`
      SELECT u.*, d.nombre as departamento_nombre, COALESCE(u.turno, hu.turno_asignado, 'Diurno') as turno_asignado
      FROM hardware_usuarios hu INNER JOIN usuarios u ON hu.usuario_id = u.id LEFT JOIN departamentos d ON u.departamento_id = d.id
      WHERE hu.hardware_id = ?
    `).all(id);

    if (usuarios.length === 0) {
      const targetUserId = hardware.usuario_id || (puesto ? puesto.usuario_id : null);
      if (targetUserId) {
        const usrSingle = dbInventario.prepare(`
          SELECT u.*, d.nombre as departamento_nombre, COALESCE(u.turno, 'Diurno') as turno_asignado
          FROM usuarios u LEFT JOIN departamentos d ON u.departamento_id = d.id WHERE u.id = ?
        `).get(targetUserId);
        if (usrSingle) usuarios.push(usrSingle);
      }
    }

    const historial = dbAuditoria.prepare('SELECT * FROM historial_activos WHERE hardware_id = ? ORDER BY id DESC').all(id);

    res.json({
      hardware,
      usuario: usuarios.length > 0 ? usuarios[0] : null,
      usuarios,
      puesto: puesto || null,
      historial: historial || []
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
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

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 SAMANDTECH ITAM activo en puerto ${PORT} (HTTPS)`);
});
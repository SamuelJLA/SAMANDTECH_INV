const Database = require('better-sqlite3');
const path = require('path');

// 1. CONEXIÓN BASE DE DATOS PRINCIPAL (INVENTARIO)
const dbInventario = new Database(path.join(__dirname, 'inventario.db'));
dbInventario.pragma('foreign_keys = ON');

// 2. CONEXIÓN BASE DE DATOS SECUNDARIA (AUDITORÍA & SEGURIDAD)
const dbAuditoria = new Database(path.join(__dirname, 'auditoria.db'));
dbAuditoria.pragma('foreign_keys = ON');

// ===================================================================
// TABLAS DE AUDITORÍA Y SEGURIDAD (auditoria.db)
// ===================================================================
dbAuditoria.exec(`
  CREATE TABLE IF NOT EXISTS usuarios_app (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_completo TEXT NOT NULL,
    email_corporativo TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    rol TEXT CHECK(rol IN ('ADMIN', 'ANALISTA', 'AUDITOR')) DEFAULT 'ANALISTA',
    debe_cambiar_pass INTEGER DEFAULT 1,
    activo INTEGER DEFAULT 1,
    grupo_id INTEGER,
    departamento_id INTEGER,
    permisos_custom_json TEXT,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS codigos_otp (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    codigo_hash TEXT NOT NULL,
    expira_en DATETIME NOT NULL,
    usado INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS historial_activos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hardware_id INTEGER NOT NULL,
    codigo_activo TEXT NOT NULL,
    tipo_evento TEXT NOT NULL,
    usuario_asignado TEXT,
    puesto_codigo TEXT,
    realizado_por TEXT NOT NULL,
    detalles TEXT,
    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS logs_sistema (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    categoria TEXT NOT NULL DEFAULT 'UI_FRONTEND',
    subcategoria TEXT NOT NULL DEFAULT 'EVENTO_UI',
    usuario_id INTEGER,
    usuario_nombre TEXT NOT NULL DEFAULT 'Sistema',
    usuario_nombre_snapshot TEXT,
    rol TEXT,
    modulo TEXT,
    accion TEXT,
    descripcion TEXT NOT NULL DEFAULT 'Sin descripción',
    detalles TEXT,
    ip_address TEXT,
    ip_origen TEXT,
    user_agent TEXT,
    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS bitacora_hardware (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hardware_id INTEGER NOT NULL,
    hardware_codigo_snapshot TEXT,
    evento_tipo TEXT NOT NULL,
    origen_texto TEXT,
    destino_texto TEXT,
    ejecutado_por_nombre TEXT,
    motivo_observacion TEXT,
    evidencias_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS roles_permisos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_grupo TEXT NOT NULL UNIQUE,
    descripcion TEXT,
    departamento_id INTEGER,
    permisos_json TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS historial_cambios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario TEXT,
    descripcion TEXT,
    serial TEXT,
    accion TEXT,
    tipo_movimiento TEXT,
    fecha TEXT,
    hardware_id INTEGER,
    codigo_activo TEXT,
    origen TEXT,
    destino TEXT,
    usuario_id INTEGER,
    puesto_id INTEGER,
    observaciones TEXT,
    ejecutado_por TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Insertar Plantillas Predeterminadas de Permisos si está vacía
try {
  const totalRoles = dbAuditoria.prepare('SELECT COUNT(*) as count FROM roles_permisos').get().count;
  if (totalRoles === 0) {
    const defaultRRHH = JSON.stringify({
      modulos: {
        dashboard: { ver: true },
        hardware: { ver: true, crear: false, editar: false, eliminar: false },
        consumibles: { ver: false, crear: false, editar: false, eliminar: false },
        croquis: { ver: true, editar_puestos: false },
        usuarios: { ver: true, crear: true, editar: true }
      }
    });

    const defaultCompras = JSON.stringify({
      modulos: {
        dashboard: { ver: true },
        hardware: { ver: true, crear: false, editar: false, eliminar: false },
        consumibles: { ver: true, crear: true, editar: true, eliminar: false },
        croquis: { ver: false, editar_puestos: false },
        usuarios: { ver: false, crear: false, editar: false }
      }
    });

    const stmt = dbAuditoria.prepare('INSERT INTO roles_permisos (nombre_grupo, descripcion, permisos_json) VALUES (?, ?, ?)');
    stmt.run('Recursos Humanos', 'Acceso a directorio de usuarios y hardware asignado', defaultRRHH);
    stmt.run('Compras / Almacén', 'Acceso a inventario de consumibles y reportes de stock', defaultCompras);
  }
} catch (e) {
  console.error("Error inicializando plantillas de roles:", e.message);
}

// ===================================================================
// TABLAS OPERATIVAS (inventario.db)
// ===================================================================
dbInventario.exec(`
  CREATE TABLE IF NOT EXISTS departamentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    prefijo TEXT,
    ubicacion_piso TEXT,
    x REAL DEFAULT 50,
    y REAL DEFAULT 88,
    w REAL DEFAULT 16,
    h REAL DEFAULT 12
  );

  CREATE TABLE IF NOT EXISTS departamentos_zonas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    departamento_id INTEGER NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    w REAL NOT NULL,
    h REAL NOT NULL,
    FOREIGN KEY (departamento_id) REFERENCES departamentos (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sam_account_name TEXT UNIQUE,
    nombre_completo TEXT NOT NULL,
    email TEXT,
    departamento_id INTEGER,
    cargo TEXT,
    turno TEXT,
    activo INTEGER DEFAULT 1,
    fecha_egreso DATETIME,
    FOREIGN KEY (departamento_id) REFERENCES departamentos(id)
  );

  CREATE TABLE IF NOT EXISTS puestos_croquis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_puesto TEXT NOT NULL UNIQUE,
    piso_area TEXT,
    punto_red TEXT,
    estado TEXT DEFAULT 'Libre',
    x REAL NOT NULL DEFAULT 0,
    y REAL NOT NULL DEFAULT 0,
    usuario_id INTEGER,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );

  CREATE TABLE IF NOT EXISTS activos_hardware (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_activo TEXT UNIQUE NOT NULL,
    tipo TEXT NOT NULL,
    marca TEXT NOT NULL,
    modelo TEXT NOT NULL,
    serial TEXT UNIQUE NOT NULL,
    hostname TEXT,
    ip_address TEXT,
    mac_address TEXT,
    cpu TEXT,
    ram TEXT,
    disco TEXT,
    especificaciones TEXT,
    observaciones TEXT,
    estado TEXT DEFAULT 'En Stock',
    ubicacion TEXT,
    ubicacion_deposito TEXT,
    puesto_id INTEGER,
    usuario_id INTEGER,
    departamento_id INTEGER,
    fecha_baja DATETIME,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (puesto_id) REFERENCES puestos_croquis(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (departamento_id) REFERENCES departamentos(id)
  );

  CREATE TABLE IF NOT EXISTS perifericos_consumibles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL,
    stock_actual INTEGER DEFAULT 0,
    stock_minimo INTEGER DEFAULT 5,
    ubicacion_deposito TEXT
  );

  CREATE TABLE IF NOT EXISTS licencias_software (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    software_nombre TEXT NOT NULL,
    clave_licencia TEXT NOT NULL,
    total_licencias INTEGER DEFAULT 1,
    licencias_en_uso INTEGER DEFAULT 0,
    fecha_vencimiento TEXT
  );

  CREATE TABLE IF NOT EXISTS historial_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hardware_id INTEGER,
    usuario_id INTEGER,
    tipo_accion TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    ejecutado_por TEXT DEFAULT 'Sistema',
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hardware_id) REFERENCES activos_hardware(id) ON DELETE SET NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS hardware_usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hardware_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    turno_asignado TEXT DEFAULT 'Diurno',
    FOREIGN KEY (hardware_id) REFERENCES activos_hardware(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );
`);

module.exports = { dbInventario, dbAuditoria, db: dbInventario };
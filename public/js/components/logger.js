// logger.js
const LOG_LEVELS = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

class Logger {
  constructor() {
    this.currentLevel = LOG_LEVELS.INFO;
    this.buffer = [];
    this.maxBufferSize = 50;
    this.flushInterval = 10000;
    
    this.initFlushTimer();
  }

  formatEntry(level, message, context = {}) {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      user: window.currentUser ? window.currentUser.username : 'anonymous',
      userAgent: navigator.userAgent
    };
  }

  log(level, message, context) {
    if (LOG_LEVELS[level] < this.currentLevel) return;

    const entry = this.formatEntry(level, message, context);

    const colors = { DEBUG: '#7f8c8d', INFO: '#2ecc71', WARN: '#f39c12', ERROR: '#e74c3c' };
    console.log(
      `%c[${entry.timestamp}] [${level}]`,
      `color: ${colors[level]}; font-weight: bold;`,
      message,
      context
    );

    this.buffer.push(entry);

    if (this.buffer.length >= this.maxBufferSize) {
      this.flush();
    }
  }

  debug(msg, ctx) { this.log('DEBUG', msg, ctx); }
  info(msg, ctx)  { this.log('INFO', msg, ctx); }
  warn(msg, ctx)  { this.log('WARN', msg, ctx); }
  error(msg, ctx) { this.log('ERROR', msg, ctx); }

async flush() {
  if (this.buffer.length === 0) return;

  const payload = [...this.buffer];
  this.buffer = [];

  // Extraer el usuario real guardado en la sesión
  const userStr = localStorage.getItem('itam_user');
  let username = 'Usuario No Identificado';
  if (userStr) {
    try {
      const parsed = JSON.parse(userStr);
      username = parsed.username || parsed.nombre || parsed.nombre_completo || username;
    } catch (e) {}
  }

  for (const item of payload) {
    try {
      const contextString = typeof item.context === 'object' 
        ? JSON.stringify(item.context) 
        : String(item.context || '');

      await fetch('/api/logs/sistema', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': username
        },
        body: JSON.stringify({
          categoria: 'UI_FRONTEND',
          subcategoria: item.level || 'INFO',
          modulo: 'Consola UI / Navegador',
          accion: item.message || 'Log Frontend',
          descripcion: item.message || 'Log Frontend',
          usuario_nombre_snapshot: username,
          detalles: contextString
        })
      });
    } catch (err) {
      console.error('Error transmitiendo log a Centinela:', err);
    }
  }
}

  initFlushTimer() {
    setInterval(() => this.flush(), this.flushInterval);
  }
}

const logger = new Logger();
window.logger = logger;
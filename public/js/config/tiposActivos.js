// Configuración Centralizada de Tipos de Activos, Prefijos y Menús
window.CONFIG_TIPOS_ACTIVOS = [
  // --- EQUIPOS / CATEGORÍAS PRINCIPALES ---
  {
    id: 'desktop',
    nombre: 'Desktop',
    prefijo: 'PC',
    menu: 'directo',
    esComputo: true,
    icono: 'fa-desktop'
  },
  {
    id: 'laptop',
    nombre: 'Laptop',
    prefijo: 'LP',
    menu: 'directo',
    esComputo: true,
    icono: 'fa-laptop'
  },
  {
    id: 'monitor',
    nombre: 'Monitor',
    prefijo: 'MN',
    menu: 'directo',
    esComputo: false,
    icono: 'fa-tv'
  },
  {
    id: 'impresora',
    nombre: 'Impresora',
    prefijo: 'PR',
    menu: 'directo',
    esComputo: false,
    icono: 'fa-print'
  },
  {
    id: 'bolso',
    nombre: 'Bolso',
    prefijo: 'BS',
    menu: 'directo',
    esComputo: false,
    icono: 'fa-briefcase'
  },

  // --- TELEFONÍA ---
  {
    id: 'telefono',
    nombre: 'Teléfono',
    prefijo: 'TF',
    menu: 'telefonia',
    esComputo: false,
    icono: 'fa-phone'
  },
  {
    id: 'lineas',
    nombre: 'Líneas',
    prefijo: 'LN',
    menu: 'telefonia',
    esComputo: false,
    icono: 'fa-sim-card'
  },

  // --- PERIFÉRICOS & ACCESORIOS ---
  {
    id: 'teclado',
    nombre: 'Teclado',
    prefijo: 'TC',
    menu: 'perifericos',
    esComputo: false,
    icono: 'fa-keyboard'
  },
  {
    id: 'mouse',
    nombre: 'Mouse',
    prefijo: 'MS',
    menu: 'perifericos',
    esComputo: false,
    icono: 'fa-computer-mouse'
  },
  {
    id: 'headset',
    nombre: 'Headset',
    prefijo: 'HS',
    menu: 'perifericos',
    esComputo: false,
    icono: 'fa-headphones'
  }
];

// Helper global para obtener datos de un tipo de activo rápidamente
window.getTipoActivoInfo = function (nombreOTipo) {
  if (!nombreOTipo) return null;
  const tLimpio = nombreOTipo.trim().toLowerCase();
  return window.CONFIG_TIPOS_ACTIVOS.find(
    item => item.nombre.toLowerCase() === tLimpio || item.id === tLimpio
  ) || {
    nombre: nombreOTipo,
    prefijo: 'EQ',
    esComputo: false,
    menu: 'directo'
  };
};
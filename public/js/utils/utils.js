// Retorna las clases de Tailwind según el tipo de turno
window.getTurnoBadgeStyle = function(turnoStr = '') {
  const t = turnoStr.toLowerCase();
  
  if (t.includes('nocturno')) {
    return 'bg-purple-500/10 text-purple-400 border-purple-500/30'; // Morado / Púrpura
  }
  if (t.includes('vespertino')) {
    return 'bg-amber-500/10 text-amber-400 border-amber-500/30';   // Ámbar / Naranja
  }
  // Diurno por defecto
  return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'; // Verde
};
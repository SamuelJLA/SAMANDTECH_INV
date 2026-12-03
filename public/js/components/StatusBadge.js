const React = window.React;

function StatusBadge({ status }) {
  if (status === 'Asignado') return <span className="...">Asignado</span>;{
    return React.createElement(
      'span',
      { className: 'px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' },
      'Asignado'
    );
  }
  
  if (status === 'En Stock') {
    return React.createElement(
      'span',
      { className: 'px-2 py-0.5 rounded text-[10px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20' },
      'En Stock'
    );
  }

  return React.createElement(
    'span',
    { className: 'px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20' },
    'En Mantenimiento'
  );
}
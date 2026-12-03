const { useState } = window.React;

function ModalNuevoUsuario({ onClose, departamentosList = [], loadAllData }) {
  const [tab, setTab] = useState('manual'); // 'manual' | 'importar'
  const [departamentoId, setDepartamentoId] = useState(departamentosList[0]?.id || '');
  
  // Formulario Manual
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [samAccount, setSamAccount] = useState('');
  const [cargo, setCargo] = useState('');

  // Formulario Archivo TXT
  const [archivoTxt, setArchivoTxt] = useState(null);
  const [preVistaLineas, setPreVistaLineas] = useState([]);

  // Auto-generar nombre.apellido al escribir el nombre
  const handleNombreChange = (val) => {
    setNombreCompleto(val);
    const partes = val.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/);
    if (partes.length >= 2) {
      setSamAccount(`${partes[0]}.${partes[1]}`);
    } else if (partes.length === 1 && partes[0] !== '') {
      setSamAccount(partes[0]);
    } else {
      setSamAccount('');
    }
  };

  // Lectura del archivo TXT local
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setArchivoTxt(file);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const contenido = evt.target.result;
      const lineas = contenido.split(/\r?\n/).filter(l => l.trim().length > 0);
      setPreVistaLineas(lineas);
    };
    reader.readAsText(file);
  };

  const handleSubmitManual = async (e) => {
    e.preventDefault();
    if (!nombreCompleto || !samAccount || !departamentoId) {
      return alert('Por favor llena los campos requeridos');
    }

    try {
      const userObj = JSON.parse(localStorage.getItem('itam_user') || '{}');
      const activeUserName = userObj.nombre_completo || userObj.nombre || 'Sistema';
      const activeUserRol = userObj.rol || 'ADMIN';

      const res = await fetch('/api/usuarios', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-name': activeUserName,
          'x-user-rol': activeUserRol
        },
        body: JSON.stringify({
          nombre_completo: nombreCompleto,
          sam_account_name: samAccount,
          cargo: cargo,
          departamento_id: departamentoId
        })
      });

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`El servidor respondió con un error no válido (${res.status} ${res.statusText})`);
      }

      const data = await res.json();
      if (res.ok) {
        if (loadAllData) await loadAllData(true);
        onClose();
      } else {
        alert(data.error || 'Error al guardar el usuario');
      }
    } catch (err) {
      console.error(err);
      alert(`❌ ${err.message || 'Error de conexión con el servidor'}`);
    }
  };

  const handleSubmitImportar = async (e) => {
    e.preventDefault();
    if (!departamentoId || preVistaLineas.length === 0) {
      return alert('Selecciona un departamento y adjunta un archivo TXT válido');
    }

    try {
      const res = await fetch('/api/usuarios/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departamento_id: departamentoId,
          lineas: preVistaLineas
        })
      });

      const data = await res.json();
      if (res.ok) {
        alert(`✓ Proceso completado. Se importaron ${data.insertados} de ${data.total} usuarios.`);
        if (loadAllData) await loadAllData(true);
        onClose();
      } else {
        alert(data.error || 'Error en la importación');
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[350]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-fade-in">
        
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-lg">
              <i className="fa-solid fa-user-plus"></i>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Gestión de Usuarios AD</h3>
              <p className="text-xs text-slate-400">Creación individual o importación desde lista TXT</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl font-bold cursor-pointer">&times;</button>
        </div>

        {/* TABS NAVEGACIÓN */}
        <div className="flex border-b border-slate-800 bg-slate-950/50 p-2 gap-2">
          <button
            onClick={() => setTab('manual')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              tab === 'manual' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-pen mr-1.5"></i> Crear Manual
          </button>
          <button
            onClick={() => setTab('importar')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              tab === 'importar' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-file-import mr-1.5"></i> Importar desde TXT
          </button>
        </div>

        {/* FORMULARIO MANUAL */}
        {tab === 'manual' && (
          <form onSubmit={handleSubmitManual} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Departamento / Unidad:</label>
              <select
                value={departamentoId}
                onChange={(e) => setDepartamentoId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {departamentosList.map(d => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Nombre y Apellido:</label>
              <input
                type="text"
                placeholder="Ej. Ana Gómez"
                value={nombreCompleto}
                onChange={(e) => handleNombreChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">sAMAccountName (Nombre de Usuario):</label>
              <input
                type="text"
                value={samAccount}
                onChange={(e) => setSamAccount(e.target.value)}
                placeholder="nombre.apellido"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-sky-400 font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Cargo (Opcional):</label>
              <input
                type="text"
                placeholder="Ej. Analista de Sistemas"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-2 bg-emerald-500 text-slate-950 text-xs font-bold rounded-xl hover:bg-emerald-400 transition cursor-pointer">Guardar Usuario</button>
            </div>
          </form>
        )}

        {/* FORMULARIO IMPORTACIÓN MASIVA */}
        {tab === 'importar' && (
          <form onSubmit={handleSubmitImportar} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Departamento Destino:</label>
              <select
                value={departamentoId}
                onChange={(e) => setDepartamentoId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
              >
                {departamentosList.map(d => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Seleccionar archivo (.TXT):</label>
              <input
                type="file"
                accept=".txt"
                onChange={handleFileChange}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-400 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-sky-500/20 file:text-sky-400 hover:file:bg-sky-500/30 cursor-pointer"
              />
              <p className="text-[10px] text-slate-500 mt-1">Formato por línea: <code>Nombre Apellido, Cargo</code> o solo <code>Nombre Apellido</code></p>
            </div>

            {preVistaLineas.length > 0 && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1">
                <span className="text-[10px] text-sky-400 font-bold uppercase block mb-1">Vista Previa ({preVistaLineas.length} registros hallados):</span>
                {preVistaLineas.slice(0, 5).map((l, i) => (
                  <div key={i} className="text-xs font-mono text-slate-400 truncate">• {l}</div>
                ))}
                {preVistaLineas.length > 5 && <div className="text-[10px] text-slate-500 italic">...y {preVistaLineas.length - 5} líneas más.</div>}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl cursor-pointer">Cancelar</button>
              <button type="submit" disabled={preVistaLineas.length === 0} className="px-4 py-2 bg-sky-500 text-slate-950 text-xs font-bold rounded-xl hover:bg-sky-400 transition disabled:opacity-50 cursor-pointer">Cargar a BD</button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}

window.ModalNuevoUsuario = ModalNuevoUsuario;
const { useState } = window.React;

window.LoginView = function LoginView({ onLoginSuccess, onBack }) {
  // Estados para controlar el flujo
  const [step, setStep] = useState('credentials'); // 'credentials' | 'otp' | 'change_password'
  
  // Formulario 1: Credenciales
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Formulario 2: OTP
  const [userId, setUserId] = useState(null);
  const [emailMascarado, setEmailMascarado] = useState('');
  const [codigoOTP, setCodigoOTP] = useState('');

  // Formulario 3: Cambio Obligatorio de Clave
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [showNuevaPassword, setShowNuevaPassword] = useState(false);

  // Estados de carga y error
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // ------------------------------------------------------------------
  // PASO 1: ENVIAR CREDENCIALES (USUARIO / CLAVE)
  // ------------------------------------------------------------------
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const contentType = res.headers.get('content-type');
      let data = {};
      if (contentType && contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const textError = await res.text();
        console.error('Respuesta no JSON del servidor:', textError);
        throw new Error(`Error en el servidor (${res.status}). Revisa la consola.`);
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || `Error de autenticación (${res.status})`);
      }

      // Si requiere cambio obligatorio de contraseña por primer ingreso
      if (data.requiereCambioPass) {
        setUserId(data.userId);
        setStep('change_password');
        setSuccessMsg(data.message || 'Se requiere cambio obligatorio de contraseña.');
        return;
      }

      // Si pasa a la verificación 2FA
      if (data.requiereOTP) {
        setUserId(data.userId);
        setEmailMascarado(data.emailMascarado);
        setStep('otp');
        return;
      }

      // Si la autenticación es directa (sin 2FA habilitado)
      if (data.token && data.usuario) {
        localStorage.setItem('itam_token', data.token);
        localStorage.setItem('itam_user', JSON.stringify({
          id: data.usuario.id,
          nombre_completo: data.usuario.nombre,
          sam_account_name: data.usuario.username,
          rol: data.usuario.rol,
          permisos_custom_json: data.usuario.permisos_custom_json
        }));
        if (onLoginSuccess) {
          onLoginSuccess(data.usuario);
        }
      }

    } catch (err) {
      console.error('Error durante handleLogin:', err);
      setErrorMsg(err.message || 'Ocurrió un error inesperado al conectar con el servidor.');

      try {
        fetch('/api/logs/sistema', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            categoria: 'UI_FRONTEND',
            subcategoria: 'ERROR_LOGIN_UI',
            descripcion: `Error en interfaz de Login: ${err.message}`,
            usuario_nombre_snapshot: username || 'Anónimo'
          })
        });
      } catch (e) {}
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------------
  // PASO 2: VERIFICAR CÓDIGO OTP
  // ------------------------------------------------------------------
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, codigoOTP })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Código OTP inválido');
      }

      localStorage.setItem('itam_token', data.token);
      localStorage.setItem('itam_user', JSON.stringify(data.usuario));

      if (onLoginSuccess) {
        onLoginSuccess(data.usuario);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------------
  // PASO 3: CAMBIO OBLIGATORIO DE CONTRASEÑA
  // ------------------------------------------------------------------
  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!nuevaPassword || nuevaPassword.trim().length < 8) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          username,
          newPassword: nuevaPassword
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'No se pudo actualizar la contraseña.');
      }

      if (data.token && (data.user || data.usuario)) {
        const userObj = data.user || data.usuario;
        localStorage.setItem('itam_token', data.token);
        localStorage.setItem('itam_user', JSON.stringify(userObj));
        if (onLoginSuccess) {
          onLoginSuccess(userObj);
        }
      }

    } catch (err) {
      console.error('Error al cambiar contraseña:', err);
      setErrorMsg(err.message || 'Ocurrió un error al actualizar la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 selection:bg-emerald-500 selection:text-slate-950 relative overflow-hidden">
      {/* Luces de fondo */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10 backdrop-blur-md">
        
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute top-5 left-5 w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-100 border border-slate-700/60 flex items-center justify-center transition shadow-md cursor-pointer group"
            title="Volver"
          >
            <i className="fa-solid fa-arrow-left text-xs group-hover:-translate-x-0.5 transition-transform"></i>
          </button>
        )}

        {/* CABECERA */}
        <div className="text-center mb-8 pt-2">
          <div className="w-14 h-14 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl shadow-lg shadow-emerald-500/10">
            <i className="fa-solid fa-server"></i>
          </div>
          <h2 className="text-xl font-black text-slate-100 tracking-wide">SAMANDTECH ITAM</h2>
          <p className="text-xs text-slate-400 mt-1">Plataforma de Gestión de Activos e Inventario</p>
        </div>

        {/* NOTIFICACIONES DE ERROR O ÉXITO */}
        {errorMsg && (
          <div className="mb-6 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs flex items-center gap-2.5 animate-fade-in">
            <i className="fa-solid fa-circle-exclamation text-sm shrink-0"></i>
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs flex items-center gap-2.5 animate-fade-in">
            <i className="fa-solid fa-circle-check text-sm shrink-0"></i>
            <span>{successMsg}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VISTA 1: INGRESO DE CREDENCIALES */}
        {/* ========================================================================= */}
        {step === 'credentials' && (
          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Usuario:</label>
              <div className="relative">
                <i className="fa-solid fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
                <input
                  type="text"
                  placeholder="Ej: nombre.apellido"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-400 font-medium transition"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Contraseña:</label>
              <div className="relative">
                <i className="fa-solid fa-key absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-10 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-400 font-medium transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition text-xs"
                  title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner animate-spin"></i>
                  <span>Validando...</span>
                </>
              ) : (
                <>
                  <span>Ingresar</span>
                  <i className="fa-solid fa-arrow-right"></i>
                </>
              )}
            </button>
          </form>
        )}

        {/* ========================================================================= */}
        {/* VISTA 2: CÓDIGO OTP (2FA CORREO) */}
        {/* ========================================================================= */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyOTP} className="space-y-4 text-xs animate-fade-in">
            <div className="p-3 bg-sky-500/10 border border-sky-500/20 rounded-xl text-sky-300 text-center text-[11px] mb-2">
              <i className="fa-solid fa-envelope-open-text block text-lg mb-1 text-sky-400"></i>
              Hemos enviado un código OTP de 6 dígitos a:
              <strong className="block text-slate-100 font-mono text-xs mt-0.5">{emailMascarado}</strong>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1.5 text-center">Código de Verificación (OTP):</label>
              <input
                type="text"
                maxLength="6"
                placeholder="123456"
                value={codigoOTP}
                onChange={(e) => setCodigoOTP(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-center text-xl font-mono tracking-[8px] text-emerald-400 focus:outline-none focus:border-emerald-400 font-bold transition"
                required
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={loading || codigoOTP.length !== 6}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner animate-spin"></i>
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-shield-check"></i>
                  <span>Ingresar al Sistema</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStep('credentials')}
              className="w-full text-slate-500 hover:text-slate-300 text-[11px] font-semibold transition mt-2 cursor-pointer"
            >
              <i className="fa-solid fa-arrow-left mr-1"></i> Volver a Credenciales
            </button>
          </form>
        )}

        {/* ========================================================================= */}
        {/* VISTA 3: CAMBIO OBLIGATORIO DE CONTRASEÑA */}
        {/* ========================================================================= */}
        {step === 'change_password' && (
          <form onSubmit={handleChangePassword} className="space-y-4 text-xs animate-fade-in">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300 text-[11px] mb-2 flex items-start gap-2">
              <i className="fa-solid fa-triangle-exclamation text-base shrink-0 mt-0.5"></i>
              <span>Es tu primer ingreso o tu contraseña ha expirado. Asigna una nueva clave personal.</span>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Nueva Contraseña:</label>
              <div className="relative">
                <input
                  type={showNuevaPassword ? "text" : "password"}
                  placeholder="Mínimo 8 caracteres"
                  value={nuevaPassword}
                  onChange={(e) => setNuevaPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 pr-10 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400 font-medium transition"
                  required
                  minLength="8"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowNuevaPassword(!showNuevaPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition text-xs"
                  title={showNuevaPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  <i className={`fa-solid ${showNuevaPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Confirmar Nueva Contraseña:</label>
              <div className="relative">
                <input
                  type={showNuevaPassword ? "text" : "password"}
                  placeholder="Repite la contraseña"
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 pr-10 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400 font-medium transition"
                  required
                  minLength="8"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner animate-spin"></i>
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-floppy-disk"></i>
                  <span>Establecer Contraseña</span>
                </>
              )}
            </button>
          </form>
        )}

      </div>
    </div>
  );
};
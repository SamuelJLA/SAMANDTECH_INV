//
/**
 * Evalúa si el usuario activo tiene permisos de edición (Crear, Modificar, Eliminar)
 * @param {Object} usuario - Objeto del usuario guardado en sesión
 * @returns {boolean}
 */
export const puedeEditar = (usuario) => {
  if (!usuario || !usuario.rol) return false;
  const rol = usuario.rol.toUpperCase();
  return rol === 'ADMIN' || rol === 'ANALISTA' || rol === 'TEC' || rol === 'TÉCNICO IT';
};

/**
 * Evalúa si el usuario es Administrador con acceso total
 * @param {Object} usuario 
 * @returns {boolean}
 */
export const esAdmin = (usuario) => {
  if (!usuario || !usuario.rol) return false;
  const rol = usuario.rol.toUpperCase();
  return rol === 'ADMIN' || rol === 'ADMINISTRADOR';
};
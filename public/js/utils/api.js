// En api.js (dentro de tus métodos HTTP)
async function request(endpoint, options = {}) {
  logger.debug(`HTTP ${options.method || 'GET'} -> ${endpoint}`);
  
  try {
    const response = await fetch(endpoint, options);
    if (!response.ok) {
      logger.warn(`Respuesta no exitosa (${response.status}) en ${endpoint}`, { status: response.status });
    }
    return await response.json();
  } catch (error) {
    logger.error(`Fallo de red/API en ${endpoint}`, { error: error.message });
    throw error;
  }
}
/**
 * The notice shown when the Google landscape cannot open (T27), in Spanish and without any
 * address. The errors of `3d-tiles-renderer` carry the whole URL («Failed to load tileset
 * "<url>" with status 401»), and that URL can hold the Cesium key or Google's session: only
 * the status code is read from them, never shown as they come.
 */
export function describeGoogleFailure(message: string): string {
  const status = /(?:status|error code)\s*(\d{3})\b/i.exec(message)?.[1];
  switch (status) {
    case '401':
    case '403':
      return 'Cesium ion ha rechazado el token: revisa que esté bien copiado, que no haya caducado y que tenga acceso a «Google Photorealistic 3D Tiles»';
    case '404':
      return 'el recurso «Google Photorealistic 3D Tiles» no está añadido a tu cuenta de Cesium ion';
    case '429':
      return 'se ha pasado el límite de peticiones de Cesium ion o de Google; prueba más tarde';
    case undefined:
      break;
    default:
      return `el servidor ha respondido con el código ${status}`;
  }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return 'no hay conexión o el servidor no responde';
  }
  return 'error desconocido';
}

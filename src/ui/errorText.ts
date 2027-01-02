/** What an error screen says (T25): plain words, and whether trying again can help. */
export interface ErrorText {
  title: string;
  detail: string;
  /** False when only reloading the app can help (a part of it failed to download). */
  canRetry: boolean;
}

// Chrome, Firefox and Safari word a failed dynamic import differently; Vite adds its own.
const CHUNK_ERRORS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
];

/** A part of the app (a section, the 3D) could not be downloaded. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return CHUNK_ERRORS.some((re) => re.test(message));
}

/** The graphics card took the 3D view away too many times in a row (T26, 5). */
export class WebGLLostError extends Error {
  constructor() {
    super('WebGL context lost too many times');
    this.name = 'WebGLLostError';
  }
}

export function describeError(error: unknown, offline = false): ErrorText {
  if (error instanceof WebGLLostError) {
    return {
      title: 'La tarjeta gráfica ha perdido la vista 3D varias veces',
      detail:
        'Se ha recuperado sola las primeras veces, pero sigue pasando. Si se repite, actualiza el controlador de la gráfica o baja la calidad del 3D en Ajustes.',
      canRetry: true,
    };
  }
  if (isChunkLoadError(error)) {
    return {
      title: 'No se ha podido cargar esta parte de la app',
      detail: offline
        ? 'No hay conexión y esta parte aún no estaba guardada en el ordenador. Vuelve a intentarlo con conexión.'
        : 'Puede que haya una versión nueva o que la conexión haya fallado. Recarga la app para traerla otra vez.',
      canRetry: false,
    };
  }
  return {
    title: 'Algo ha fallado en esta pantalla',
    detail:
      'Tus datos guardados no se han tocado. Vuelve a intentarlo y, si sigue igual, recarga la app.',
    canRetry: true,
  };
}

/** One line for the «Detalles» box, so the error can be reported. */
export function errorDetail(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

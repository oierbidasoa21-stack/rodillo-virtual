/**
 * Largest size accepted for each kind of file the app imports (T19). The check runs on
 * the file's size before reading it, so a huge or wrong file never hangs the tab.
 */
export type ImportKind = 'backup' | 'backupEncrypted' | 'gpx' | 'zwo' | 'plan' | 'athlete';

const MB = 1024 * 1024;

export const IMPORT_LIMIT_BYTES: Record<ImportKind, number> = {
  // Recordings take about 400 KB per hour: 200 hours of riding fit with room to spare.
  backup: 200 * MB,
  // The same backup encrypted, in base64: a third more.
  backupEncrypted: 270 * MB,
  // A 300 km route with a point every second is about 5 MB.
  gpx: 20 * MB,
  // A real .zwo is a few KB.
  zwo: 1 * MB,
  // Text written by a person or an agent.
  plan: 1 * MB,
  // A handful of fields.
  athlete: 64 * 1024,
};

const LABEL: Record<ImportKind, string> = {
  backup: 'una copia de seguridad',
  backupEncrypted: 'una copia de seguridad cifrada',
  gpx: 'un GPX',
  zwo: 'un .zwo',
  plan: 'un plan',
  athlete: 'un athlete.json',
};

/** "25,3 MB", "64 KB": sizes as people read them, in Spanish. */
export function formatBytes(bytes: number): string {
  if (bytes >= MB) {
    const mb = bytes / MB;
    return `${(Math.round(mb * 10) / 10).toString().replace('.', ',')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Null if a file of `bytes` can be imported as `kind`; otherwise the message to show,
 * with its size and the limit.
 */
export function checkImportSize(kind: ImportKind, bytes: number): string | null {
  const limit = IMPORT_LIMIT_BYTES[kind];
  if (bytes <= limit) return null;
  return `El archivo pesa ${formatBytes(bytes)} y el máximo para ${LABEL[kind]} es ${formatBytes(limit)}. Comprueba que es el archivo correcto.`;
}

/** Most characters of a pasted plan: the same limit as a plan file (one byte per character is enough). */
export const PLAN_TEXT_MAX_CHARS = IMPORT_LIMIT_BYTES.plan;

import { describe, expect, it } from 'vitest';
import { IMPORT_LIMIT_BYTES, checkImportSize, formatBytes } from './importLimits';

const MB = 1024 * 1024;

describe('import size limits', () => {
  it('accepts a file at the limit and rejects one byte more', () => {
    expect(checkImportSize('gpx', IMPORT_LIMIT_BYTES.gpx)).toBeNull();
    expect(checkImportSize('gpx', IMPORT_LIMIT_BYTES.gpx + 1)).not.toBeNull();
  });

  it('says the size and the limit: a 25.3 MB GPX against 20 MB', () => {
    // 25.3 MB = 26 528 563 bytes (25.3 × 1 048 576, rounded).
    expect(checkImportSize('gpx', 26_528_563)).toBe(
      'El archivo pesa 25,3 MB y el máximo para un GPX es 20 MB. Comprueba que es el archivo correcto.',
    );
  });

  it('uses KB below a megabyte: a 100 KB athlete.json against 64 KB', () => {
    expect(checkImportSize('athlete', 100 * 1024)).toBe(
      'El archivo pesa 100 KB y el máximo para un athlete.json es 64 KB. Comprueba que es el archivo correcto.',
    );
  });

  it('lets through what real files weigh', () => {
    expect(checkImportSize('backup', 80 * MB)).toBeNull(); // a year of riding
    expect(checkImportSize('gpx', 5 * MB)).toBeNull(); // 300 km at 1 point per second
    expect(checkImportSize('zwo', 4 * 1024)).toBeNull();
    expect(checkImportSize('plan', 20 * 1024)).toBeNull();
    expect(checkImportSize('athlete', 2 * 1024)).toBeNull();
  });

  it('gives the encrypted backup a third more room: the same data in base64', () => {
    expect(IMPORT_LIMIT_BYTES.backupEncrypted).toBe(270 * MB);
    expect(checkImportSize('backupEncrypted', 260 * MB)).toBeNull();
    expect(checkImportSize('backupEncrypted', 271 * MB)).toMatch(
      /copia de seguridad cifrada es 270 MB/,
    );
  });

  it('formats sizes in Spanish', () => {
    expect(formatBytes(200 * MB)).toBe('200 MB');
    expect(formatBytes(1.5 * MB)).toBe('1,5 MB');
    expect(formatBytes(64 * 1024)).toBe('64 KB');
    expect(formatBytes(10)).toBe('1 KB');
  });
});

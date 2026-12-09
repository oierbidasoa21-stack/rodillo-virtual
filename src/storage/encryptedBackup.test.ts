import { describe, expect, it } from 'vitest';
import {
  ENCRYPTION,
  decryptBackup,
  encryptBackup,
  encryptedFileName,
  isEncryptedBackup,
} from './encryptedBackup';

// An invented backup: no real data. Tests use few iterations to stay fast; the
// real number is checked on its own below.
const backup = { app: 'rodillo-virtual', format: 4, workouts: [{ id: 'w1', name: 'Prueba ñ €' }] };
const FAST = 1_000;

describe('encrypted backup', () => {
  it('uses PBKDF2-SHA-256 with 600 000 iterations, a 16-byte salt and a 12-byte IV', async () => {
    expect(ENCRYPTION.iterations).toBe(600_000);
    const env = await encryptBackup(backup, 'una contraseña larga');
    expect(env.iterations).toBe(600_000);
    expect(atob(env.salt).length).toBe(16);
    expect(atob(env.iv).length).toBe(12);
    expect(env.kdf).toBe('PBKDF2-SHA-256');
  });

  it('comes back the same after a round trip, accents and all', async () => {
    const env = await encryptBackup(backup, 'una contraseña larga', FAST);
    expect(isEncryptedBackup(env)).toBe(true);
    // Nothing of the backup can be read in the file.
    expect(JSON.stringify(env)).not.toContain('Prueba');
    expect(await decryptBackup(env, 'una contraseña larga')).toEqual({ ok: true, value: backup });
  });

  it('says so clearly when the password is wrong', async () => {
    const env = await encryptBackup(backup, 'una contraseña larga', FAST);
    const r = await decryptBackup(env, 'otra contraseña');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/contraseña no es la correcta/);
  });

  it('rejects a file with one byte changed', async () => {
    const env = await encryptBackup(backup, 'una contraseña larga', FAST);
    const bytes = Uint8Array.from(atob(env.data), (c) => c.charCodeAt(0));
    bytes[5] = (bytes[5] ?? 0) ^ 1;
    const changed = { ...env, data: btoa(String.fromCharCode(...bytes)) };
    expect((await decryptBackup(changed, 'una contraseña larga')).ok).toBe(false);
  });

  it('gives a new salt and IV every time, even with the same password', async () => {
    const a = await encryptBackup(backup, 'una contraseña larga', FAST);
    const b = await encryptBackup(backup, 'una contraseña larga', FAST);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.data).not.toBe(b.data);
  });

  it('refuses unknown versions and absurd iteration counts, and recognises only its envelope', async () => {
    const env = await encryptBackup(backup, 'x', FAST);
    expect((await decryptBackup({ ...env, version: 2 }, 'x')).ok).toBe(false);
    expect((await decryptBackup({ ...env, iterations: 1e9 }, 'x')).ok).toBe(false);
    expect(isEncryptedBackup(backup)).toBe(false);
    expect(isEncryptedBackup(null)).toBe(false);
  });

  it('names the file after the usual one', () => {
    expect(encryptedFileName('rodillo-virtual-copia-2026-12-09.json')).toBe(
      'rodillo-virtual-copia-2026-12-09-cifrada.json',
    );
  });
});

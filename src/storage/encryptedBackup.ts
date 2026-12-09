import { BACKUP_APP } from './backup';

/**
 * Optional encrypted backup (T19, step 3), with WebCrypto and no dependencies. The key
 * comes from the password with PBKDF2-SHA-256 (600 000 iterations, the number OWASP
 * recommends for it) and a random 16-byte salt; the backup is encrypted with AES-GCM
 * (256 bits, random 12-byte IV), which also authenticates it, so a wrong password or a
 * changed byte is always caught. The password is never stored, not even in the browser.
 */
export const ENCRYPTION = {
  version: 1,
  kdf: 'PBKDF2-SHA-256',
  iterations: 600_000,
  saltBytes: 16,
  ivBytes: 12,
  /** Shortest password accepted when exporting. */
  minPasswordLength: 8,
} as const;

/** The file of an encrypted backup: a JSON envelope around the encrypted bytes. */
export interface EncryptedBackup {
  app: typeof BACKUP_APP;
  format: 'encrypted';
  version: number;
  kdf: typeof ENCRYPTION.kdf;
  iterations: number;
  /** Base64. */
  salt: string;
  iv: string;
  data: string;
}

function toBase64(bytes: Uint8Array): string {
  // In slices: String.fromCharCode with a whole backup would overflow the call stack.
  let out = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    out += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(out);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Encrypts a backup (any JSON value) with a password. `iterations` only lower in tests. */
export async function encryptBackup(
  backup: unknown,
  password: string,
  iterations: number = ENCRYPTION.iterations,
): Promise<EncryptedBackup> {
  const salt = crypto.getRandomValues(new Uint8Array(ENCRYPTION.saltBytes));
  const iv = crypto.getRandomValues(new Uint8Array(ENCRYPTION.ivBytes));
  const key = await deriveKey(password, salt, iterations);
  const plain = new TextEncoder().encode(JSON.stringify(backup));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return {
    app: BACKUP_APP,
    format: 'encrypted',
    version: ENCRYPTION.version,
    kdf: ENCRYPTION.kdf,
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(sealed),
  };
}

/** Whether a parsed file is an encrypted backup of this app (its fields, not yet the password). */
export function isEncryptedBackup(v: unknown): v is EncryptedBackup {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    o.app === BACKUP_APP &&
    o.format === 'encrypted' &&
    typeof o.salt === 'string' &&
    typeof o.iv === 'string' &&
    typeof o.data === 'string' &&
    typeof o.iterations === 'number'
  );
}

export type DecryptResult = { ok: true; value: unknown } | { ok: false; error: string };

/**
 * Opens an encrypted backup. A wrong password and a changed file cannot be told apart
 * (that is what GCM's check guarantees), so both give the same message. The result is a
 * plain backup to validate as usual (`parseBackup`).
 */
export async function decryptBackup(
  env: EncryptedBackup,
  password: string,
): Promise<DecryptResult> {
  if (env.version !== ENCRYPTION.version || env.kdf !== ENCRYPTION.kdf) {
    return { ok: false, error: 'Esta copia cifrada es de un formato que esta versión no conoce.' };
  }
  // A sane range: a file that asks for absurd work is not ours.
  if (!Number.isInteger(env.iterations) || env.iterations < 1 || env.iterations > 10_000_000) {
    return { ok: false, error: 'La copia cifrada está dañada.' };
  }
  let plain: ArrayBuffer;
  try {
    const key = await deriveKey(password, fromBase64(env.salt), env.iterations);
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(env.iv) },
      key,
      fromBase64(env.data),
    );
  } catch {
    return {
      ok: false,
      error:
        'No se puede abrir la copia: la contraseña no es la correcta o el archivo está dañado.',
    };
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(plain)) };
  } catch {
    return { ok: false, error: 'La copia cifrada está dañada.' };
  }
}

/** The file name of an encrypted backup: the usual one, ending in `-cifrada.json`. */
export function encryptedFileName(plainName: string): string {
  return plainName.replace(/\.json$/, '-cifrada.json');
}

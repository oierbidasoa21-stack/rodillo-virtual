import { fitCrc } from './crc';

/**
 * A minimal FIT file writer (phase 15b, #61): definition and data messages,
 * little endian, with the 14-byte header and both CRCs. Written from the FIT
 * protocol, not from Garmin's SDK, whose licence forbids publishing it (the
 * app is public); the SDK only checks our files in the tests.
 */

/** FIT base types used here, with their size and «no value» marker. */
export const BASE = {
  enum: { id: 0x00, size: 1, invalid: 0xff },
  uint8: { id: 0x02, size: 1, invalid: 0xff },
  sint32: { id: 0x85, size: 4, invalid: 0x7fffffff },
  uint16: { id: 0x84, size: 2, invalid: 0xffff },
  uint32: { id: 0x86, size: 4, invalid: 0xffffffff },
  uint32z: { id: 0x8c, size: 4, invalid: 0 },
  string: { id: 0x07, size: 0, invalid: 0 },
} as const;

export type BaseName = keyof typeof BASE;

export interface FieldDef {
  num: number;
  type: BaseName;
  /** Bytes, only for strings (null-terminated and padded). */
  size?: number;
}

/** Seconds from the Unix epoch to the FIT epoch, 1989-12-31 00:00:00 UTC. */
export const FIT_EPOCH_S = 631_065_600;
export const fitTime = (ms: number) => Math.round(ms / 1000) - FIT_EPOCH_S;

/** FIT protocol 2.0 and the profile version the files follow (21.222). */
const PROTOCOL_VERSION = 0x20;
const PROFILE_VERSION = 21222;
const HEADER_SIZE = 14;

export class FitWriter {
  private chunks: number[] = [];
  private defs = new Map<number, FieldDef[]>();

  /** Declares local message `local` (0–15) as global message `global` with these fields. */
  define(local: number, global: number, fields: FieldDef[]): void {
    this.defs.set(local, fields);
    const c = this.chunks;
    c.push(0x40 | local, 0, 0, global & 0xff, global >> 8, fields.length);
    for (const f of fields) c.push(f.num, sizeOf(f), BASE[f.type].id);
  }

  /** Writes a data message; a null value is written as the type's «no value». */
  write(local: number, values: readonly (number | string | null)[]): void {
    const fields = this.defs.get(local);
    if (!fields || fields.length !== values.length) throw new Error(`FIT: bad message ${local}`);
    const c = this.chunks;
    c.push(local);
    fields.forEach((f, i) => {
      const v = values[i] ?? null;
      if (f.type === 'string') {
        const bytes = new TextEncoder().encode(typeof v === 'string' ? v : '');
        const size = sizeOf(f);
        for (let k = 0; k < size; k++) c.push(k < size - 1 && k < bytes.length ? bytes[k]! : 0);
        return;
      }
      const base = BASE[f.type];
      let n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : base.invalid;
      // Out of range for the type: «no value» rather than a wrapped, wrong number.
      if (!fits(f.type, n)) n = base.invalid;
      for (let k = 0; k < base.size; k++) c.push((n >>> (8 * k)) & 0xff);
    });
  }

  /** The whole file: header (with its CRC), the messages and the file CRC. */
  bytes(): Uint8Array {
    const dataSize = this.chunks.length;
    const out = new Uint8Array(HEADER_SIZE + dataSize + 2);
    const view = new DataView(out.buffer);
    out[0] = HEADER_SIZE;
    out[1] = PROTOCOL_VERSION;
    view.setUint16(2, PROFILE_VERSION, true);
    view.setUint32(4, dataSize, true);
    out.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"
    view.setUint16(12, fitCrc(out, 0, 12), true);
    out.set(this.chunks, HEADER_SIZE);
    view.setUint16(HEADER_SIZE + dataSize, fitCrc(out, 0, HEADER_SIZE + dataSize), true);
    return out;
  }
}

function sizeOf(f: FieldDef): number {
  return f.type === 'string' ? (f.size ?? 16) : BASE[f.type].size;
}

function fits(type: BaseName, n: number): boolean {
  switch (type) {
    case 'enum':
    case 'uint8':
      return n >= 0 && n < 0xff;
    case 'uint16':
      return n >= 0 && n < 0xffff;
    case 'uint32':
      return n >= 0 && n < 0xffffffff;
    case 'uint32z':
      return n > 0 && n <= 0xffffffff;
    case 'sint32':
      return n >= -0x7fffffff && n < 0x7fffffff;
    default:
      return true;
  }
}

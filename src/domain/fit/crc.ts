/**
 * The FIT CRC-16, as the FIT protocol defines it: a 16-entry table, each byte
 * processed as two nibbles, low nibble first. It guards the file header and
 * the whole file.
 */
const TABLE = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401,
  0x5000, 0x9c01, 0x8801, 0x4400,
];

export function fitCrc(bytes: Uint8Array, from = 0, to = bytes.length, crc = 0): number {
  for (let i = from; i < to; i++) {
    const b = bytes[i]!;
    let tmp = TABLE[crc & 0xf]!;
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ TABLE[b & 0xf]!;
    tmp = TABLE[crc & 0xf]!;
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ TABLE[(b >> 4) & 0xf]!;
  }
  return crc;
}

import { deflateSync } from 'node:zlib';
import type { Page } from '@playwright/test';

/**
 * Invented data for the end-to-end test (T25, 2): every outside service the app calls
 * is answered here, so the test needs no network and never depends on someone else's
 * server being up. Nothing real: a flat valley in the Alps, a green photo and a few
 * made-up houses by the road.
 */

// PNG: CRC-32 of each chunk, as the format asks.
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** A 256 × 256 PNG of one colour. */
export function solidPng(r: number, g: number, b: number, side = 256): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(side, 0);
  ihdr.writeUInt32BE(side, 4);
  ihdr[8] = 8; // bits per channel
  ihdr[9] = 2; // RGB
  const row = Buffer.alloc(1 + side * 3);
  for (let i = 0; i < side; i++) row.set([r, g, b], 1 + i * 3);
  const raw = Buffer.concat(Array.from({ length: side }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Terrarium relief: height = R × 256 + G + B / 256 − 32 768, so (128, 100, 0) is 100 m. */
export const FLAT_RELIEF = solidPng(128, 100, 0);
/** The satellite photo: grass. */
export const GREEN_PHOTO = solidPng(96, 140, 72);

/** An invented ride of about 1.5 km along a valley in the Alps, outside Spain and France. */
export const ROUTE_NAME = 'Valle de prueba (inventada)';
const START = { lat: 46.5, lon: 9.5 };
export const ROUTE_POINTS: [number, number, number][] = Array.from({ length: 31 }, (_, i) => {
  const t = i / 30;
  return [START.lat + 0.004 * t, START.lon + 0.018 * t, 100 + 20 * Math.sin(t * Math.PI)];
});

export function routeGpx(): string {
  const pts = ROUTE_POINTS.map(
    ([lat, lon, ele]) =>
      `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele></trkpt>`,
  ).join('');
  return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${ROUTE_NAME}</name><trkseg>${pts}</trkseg></trk></gpx>`;
}

/** Overpass's answer: four made-up houses 25 m either side of the start of the road. */
function overpassAnswer() {
  const elements: unknown[] = [];
  let id = 1;
  for (let k = 0; k < 4; k++) {
    const t = 0.05 + k * 0.05;
    const lat = START.lat + 0.004 * t;
    const lon = START.lon + 0.018 * t;
    const side = k % 2 ? 1 : -1;
    // About 25 m north or south of the road, 12 × 10 m.
    const c = { lat: lat + side * 0.000225, lon };
    const dLat = 0.00005;
    const dLon = 0.00008;
    const geometry = [
      { lat: c.lat - dLat, lon: c.lon - dLon },
      { lat: c.lat - dLat, lon: c.lon + dLon },
      { lat: c.lat + dLat, lon: c.lon + dLon },
      { lat: c.lat + dLat, lon: c.lon - dLon },
      { lat: c.lat - dLat, lon: c.lon - dLon },
    ];
    elements.push({
      type: 'way',
      id: id++,
      tags: { building: 'house', 'building:levels': '2' },
      geometry,
    });
  }
  return { version: 0.6, elements };
}

/** Answers every outside service with the invented data above; anything else unknown fails. */
export async function fakeOutsideServices(page: Page): Promise<void> {
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://elevation-tiles-prod.s3.amazonaws.com/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/png', headers: cors, body: FLAT_RELIEF }),
  );
  await page.route('https://tiles.maps.eox.at/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/png', headers: cors, body: GREEN_PHOTO }),
  );
  await page.route('https://overpass-api.de/**', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: cors,
      body: JSON.stringify(overpassAnswer()),
    }),
  );
}

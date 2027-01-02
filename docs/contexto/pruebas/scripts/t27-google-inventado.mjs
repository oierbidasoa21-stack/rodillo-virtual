// T27 · Prototipo del paisaje de Google con teselas INVENTADAS. Nada de Google ni de
// Cesium de verdad: Playwright contesta en su lugar con respuestas de la misma forma.
// - api.cesium.com: el recurso 2275207 como «externo», con una URL de Google inventada
//   y los créditos de Cesium ion con un logo de mentira;
// - tile.googleapis.com: un root.json con la sesión en la URL de su hijo, y una tesela
//   GLB con un suelo a cuadros de 2 km y dos postes: rojo 300 m al este y azul 300 m al
//   norte, para ver que el norte queda delante en la carretera y el este a la derecha.
// Ruta inventada, recta hacia el norte, 2 km a 50 m sobre el mar, cerca de 43,30 N 2,00 O.
// Comprueba: la vista dice «Paisaje de Google», se ven los créditos («Google Maps», el
// de la tesela y el logo), no hay minimapa, el ajuste de altura se guarda, cada petición
// a root.json se cuenta, y con el token rechazado vuelve al paisaje de la app sin
// reintentar, y que la textura de dentro de la tesela se carga (sin bloqueos de la CSP).
// Guarda t27-ajustes.png, t27-google-inventado.png y t27-google-fallo.png.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = process.env.OUT ?? '.';
const ROUTE = 'Recta hacia el norte (inventada)';
const LAT0 = 43.3;
const LON0 = -2.0;
const ELE = 50;

// ---- The geoid, as the app works it out (same grid and formula).
function geoidAt(lat, lon) {
  const buf = readFileSync(new URL('../../../../public/egm96-1deg.bin', import.meta.url));
  const at = (r, c) => buf.readInt16LE((r * 360 + c) * 2) / 10;
  const row = 90 - lat;
  const col = (((lon + 180) % 360) + 360) % 360;
  const r0 = Math.floor(row);
  const c0 = Math.floor(col);
  const fr = row - r0;
  const fc = col - c0;
  return (
    at(r0, c0) * (1 - fr) * (1 - fc) +
    at(r0, (c0 + 1) % 360) * (1 - fr) * fc +
    at(r0 + 1, c0) * fr * (1 - fc) +
    at(r0 + 1, (c0 + 1) % 360) * fr * fc
  );
}

// ---- East-north-up frame at a point, as a 3D Tiles transform (column major).
function enuTransform(latDeg, lonDeg, h) {
  const a = 6378137;
  const e2 = 6.69437999014e-3;
  const f = (latDeg * Math.PI) / 180;
  const l = (lonDeg * Math.PI) / 180;
  const n = a / Math.sqrt(1 - e2 * Math.sin(f) ** 2);
  const X = (n + h) * Math.cos(f) * Math.cos(l);
  const Y = (n + h) * Math.cos(f) * Math.sin(l);
  const Z = (n * (1 - e2) + h) * Math.sin(f);
  const E = [-Math.sin(l), Math.cos(l), 0];
  const N = [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)];
  const U = [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)];
  return [...E, 0, ...N, 0, ...U, 0, X, Y, Z, 1];
}

// An 8×8 PNG, white and light grey squares: the ground's texture, packed inside the GLB as
// Google's are. three.js reads such images through blob: URLs, which the CSP must allow
// (connect-src blob:); without it the tiles showed with no texture, and this catches it.
function checkerPng() {
  const n = 8;
  const raw = Buffer.alloc(n * (1 + n * 3));
  for (let y = 0; y < n; y++) {
    raw[y * (1 + n * 3)] = 0;
    for (let x = 0; x < n; x++) {
      const v = (x + y) % 2 ? 255 : 200;
      raw.fill(v, y * (1 + n * 3) + 1 + x * 3, y * (1 + n * 3) + 4 + x * 3);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, k) => {
    let c = k;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0);
  ihdr.writeUInt32BE(n, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- A GLB: 2 km checkerboard ground and two posts. glTF is y-up: x east, y up, z south.
function groundGlb() {
  const pos = [];
  const col = [];
  const uv = [];
  const idx = [];
  const quad = (x0, z0, x1, z1, y, c) => {
    const i = pos.length / 3;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    uv.push(0, 0, 4, 0, 4, 4, 0, 4);
    for (let k = 0; k < 4; k++) col.push(...c);
    idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  };
  const box = (cx, cz, w, hgt, c) => {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - w / 2;
    const z1 = cz + w / 2;
    const faces = [
      [
        [x0, 0, z1],
        [x1, 0, z1],
        [x1, hgt, z1],
        [x0, hgt, z1],
      ],
      [
        [x1, 0, z0],
        [x0, 0, z0],
        [x0, hgt, z0],
        [x1, hgt, z0],
      ],
      [
        [x1, 0, z1],
        [x1, 0, z0],
        [x1, hgt, z0],
        [x1, hgt, z1],
      ],
      [
        [x0, 0, z0],
        [x0, 0, z1],
        [x0, hgt, z1],
        [x0, hgt, z0],
      ],
    ];
    for (const f of faces) {
      const i = pos.length / 3;
      for (const v of f) {
        pos.push(...v);
        col.push(...c);
        uv.push(0, 0);
      }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  };
  const cell = 100;
  for (let gx = -10; gx < 10; gx++)
    for (let gz = -10; gz < 10; gz++) {
      const even = (gx + gz) % 2 === 0;
      quad(
        gx * cell,
        gz * cell,
        (gx + 1) * cell,
        (gz + 1) * cell,
        -0.5,
        even ? [0.35, 0.55, 0.25] : [0.55, 0.45, 0.3],
      );
    }
  box(300, 0, 8, 40, [0.9, 0.1, 0.1]); // red: 300 m east
  box(0, -300, 8, 40, [0.1, 0.3, 0.95]); // blue: 300 m north (−z)
  const posBuf = Buffer.from(new Float32Array(pos).buffer);
  const colBuf = Buffer.from(new Float32Array(col).buffer);
  const idxBuf = Buffer.from(new Uint32Array(idx).buffer);
  const uvBuf = Buffer.from(new Float32Array(uv).buffer);
  const png = checkerPng();
  const pngBuf = png.length % 4 ? Buffer.concat([png, Buffer.alloc(4 - (png.length % 4))]) : png;
  const bin = Buffer.concat([posBuf, colBuf, idxBuf, uvBuf, pngBuf]);
  const uvAt = posBuf.length + colBuf.length + idxBuf.length;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  const json = {
    asset: { version: '2.0', copyright: 'Datos de prueba inventados' },
    extensionsUsed: ['KHR_materials_unlit'],
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    materials: [
      {
        pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], baseColorTexture: { index: 0 } },
        extensions: { KHR_materials_unlit: {} },
      },
    ],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, COLOR_0: 1, TEXCOORD_0: 3 }, indices: 2, material: 0 },
        ],
      },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 10497, wrapT: 10497 }],
    images: [{ bufferView: 4, mimeType: 'image/png' }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBuf.length },
      { buffer: 0, byteOffset: posBuf.length, byteLength: colBuf.length },
      { buffer: 0, byteOffset: posBuf.length + colBuf.length, byteLength: idxBuf.length },
      { buffer: 0, byteOffset: uvAt, byteLength: uvBuf.length },
      { buffer: 0, byteOffset: uvAt + uvBuf.length, byteLength: png.length },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count: col.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5125, count: idx.length, type: 'SCALAR' },
      { bufferView: 3, componentType: 5126, count: uv.length / 2, type: 'VEC2' },
    ],
  };
  let jsonBuf = Buffer.from(JSON.stringify(json));
  if (jsonBuf.length % 4)
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - (jsonBuf.length % 4), 0x20)]);
  let binBuf = bin;
  if (binBuf.length % 4) binBuf = Buffer.concat([binBuf, Buffer.alloc(4 - (binBuf.length % 4))]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const chunk = (buf, type) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(buf.length, 0);
    h.writeUInt32LE(type, 4);
    return Buffer.concat([h, buf]);
  };
  return Buffer.concat([header, chunk(jsonBuf, 0x4e4f534a), chunk(binBuf, 0x004e4942)]);
}

const gpx = () => {
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push([LAT0 - 0.009 + (0.018 * i) / 40, LON0, ELE]);
  return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${ROUTE}</name><trkseg>${pts
    .map(
      ([lat, lon, e]) =>
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${e}</ele></trkpt>`,
    )
    .join('')}</trkseg></trk></gpx>`;
};

// A 16×16 blue square as the made-up logo.
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGElEQVR4nGNkaPjPQApgIkn1qIZRDaMaAAEGAasw5zLqjpMAAAAASUVORK5CYII=';

async function mock(page, { fail = false, calls }) {
  await page.route('https://api.cesium.com/**', (route) => {
    calls.ion.push(route.request().url());
    if (fail)
      return route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: '{"code":"InvalidCredentials"}',
      });
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        type: '3DTILES',
        externalType: 'GOOGLE_2D_MAPS',
        options: { url: 'https://tile.googleapis.com/v1/3dtiles/root.json?key=CLAVE-INVENTADA' },
        attributions: [
          {
            html: `<a href="https://cesium.com"><img alt="Cesium ion" src="${LOGO}"></a>`,
            collapsible: false,
          },
        ],
      }),
    });
  });
  // Where the app lays the tiles: the route's lowest point + the geoid, at its centre.
  const h = ELE + geoidAt(LAT0, LON0);
  await page.route('https://tile.googleapis.com/**', (route) => {
    const url = route.request().url();
    calls.google.push(url);
    if (url.includes('/root.json')) {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          asset: { version: '1.0' },
          geometricError: 500,
          root: {
            transform: enuTransform(LAT0, LON0, h),
            boundingVolume: { box: [0, 0, 20, 1100, 0, 0, 0, 1100, 0, 0, 0, 60] },
            geometricError: 100,
            refine: 'REPLACE',
            children: [
              {
                boundingVolume: { box: [0, 0, 20, 1100, 0, 0, 0, 1100, 0, 0, 0, 60] },
                geometricError: 0,
                content: { uri: 'files/suelo.glb?session=SESION-INVENTADA' },
              },
            ],
          },
        }),
      });
    }
    return route.fulfill({ contentType: 'model/gltf-binary', body: groundGlb() });
  });
}

async function openDemo(page) {
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  await page.getByLabel('Ruta de la demo').selectOption({ label: ROUTE });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('.world-stage canvas').waitFor({ timeout: 30_000 });
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The texture inside the tile must load: a CSP block or a failed texture shows here.
  const textureErrors = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Couldn't load texture/i.test(m.text()))
      textureErrors.push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  const calls = { ion: [], google: [] };
  await mock(page, { calls });
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.isVisible({ timeout: 3000 }).catch(() => false)) await skip.click();

  // The invented route.
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'recta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx()),
  });
  await page
    .locator('article.card', { has: page.locator('h3', { hasText: ROUTE }) })
    .first()
    .waitFor();

  // Ajustes: the mode on and a made-up token.
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#google-tiles').check();
  await page.locator('#ion-token').fill('TOKEN-INVENTADO');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const tokenField = await page.locator('#ion-token').getAttribute('type');
  const card = page.locator('.card', { has: page.locator('#google-tiles') });
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${OUT}/t27-ajustes.png` });

  // A demo on the route: the Google landscape.
  await openDemo(page);
  await page
    .locator('.world-attribution-google', { hasText: 'Datos de prueba inventados' })
    .waitFor({ timeout: 60_000 });
  await page.waitForTimeout(4000);
  const pill = await page.locator('.world-kind').innerText();
  const credits = await page.locator('.world-attribution-google').innerText();
  const logo = await page.locator('.world-attribution-google img.credit-logo').count();
  const minimap = await page.locator('.ride-map').count();
  await page.locator('.world-stage').screenshot({ path: `${OUT}/t27-google-inventado.png` });
  await page.getByRole('button', { name: 'Subir' }).click();
  const height = await page.locator('.google-height').innerText();
  const stored = await page.evaluate(() => ({
    loads: localStorage.getItem('rv.google.loads'),
    offsets: localStorage.getItem('rv.google.heightOffsets'),
  }));
  const ionUrl = calls.ion[0] ?? '';
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  // The token rejected: back to the app's landscape, with a notice, and no retries.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const failCalls = { ion: [], google: [] };
  await mock(page, { fail: true, calls: failCalls });
  await openDemo(page);
  await page.locator('.google-notice').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(5000);
  const notice = await page.locator('.google-notice').innerText();
  const pillAfterFail = await page.locator('.world-kind').innerText();
  await page.locator('.world-stage').screenshot({ path: `${OUT}/t27-google-fallo.png` });

  return {
    tokenField,
    pill,
    credits,
    logo,
    minimap,
    height,
    stored,
    ionRequests: calls.ion.length,
    ionTokenInQuery: /access_token=TOKEN-INVENTADO/.test(ionUrl),
    rootRequests: calls.google.filter((u) => u.includes('/root.json')).length,
    tileRequests: calls.google.filter((u) => u.includes('/files/')).map((u) => new URL(u).search),
    notice,
    pillAfterFail,
    ionRequestsOnFail: failCalls.ion.length,
    errors,
    textureErrors,
  };
}

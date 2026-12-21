// T25 · 5: importar KML y TCX. Rutas INVENTADAS (nada del usuario):
// - un KML sin altitud: sale el aviso, «Pedir la altitud» la saca del relieve (aquí, una
//   tesela de relieve plano inventada) y la ruta queda marcada «Altitud del relieve»;
// - un TCX con altitud: se importa directamente;
// - un TCX de una salida en rodillo, sin posiciones: error claro.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import { deflateSync } from 'node:zlib';

const OUT = process.env.OUT ?? '.';

// A 256 × 256 PNG of one colour: Terrarium (128, 100, 0) is 100 m.
function solidPng(r, g, b, side = 256) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const x of buf) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(side, 0);
  ihdr.writeUInt32BE(side, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + side * 3);
  for (let i = 0; i < side; i++) row.set([r, g, b], 1 + i * 3);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: side }, () => row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const pts = Array.from({ length: 21 }, (_, i) => [46.5 + 0.002 * (i / 20), 9.5 + 0.012 * (i / 20)]);
const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Valle KML (inventada)</name><LineString><coordinates>${pts
  .map(([lat, lon]) => `${lon},${lat},0`)
  .join(' ')}</coordinates></LineString></Placemark></Document></kml>`;
const tcxPoint = (lat, lon, alt) =>
  `<Trackpoint>${lat === null ? '' : `<Position><LatitudeDegrees>${lat}</LatitudeDegrees><LongitudeDegrees>${lon}</LongitudeDegrees></Position>`}${alt === null ? '' : `<AltitudeMeters>${alt}</AltitudeMeters>`}</Trackpoint>`;
const tcx = `<?xml version="1.0"?><TrainingCenterDatabase><Courses><Course><Name>Subida TCX (inventada)</Name><Track>${pts
  .map(([lat, lon], i) => tcxPoint(lat, lon, 100 + i * 4))
  .join('')}</Track></Course></Courses></TrainingCenterDatabase>`;
const indoor = `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Biking"><Lap><Track>${tcxPoint(null, null, null)}${tcxPoint(null, null, null)}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://elevation-tiles-prod.s3.amazonaws.com/**', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: solidPng(128, 100, 0),
    }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  const input = page.locator('input[type=file][accept*=".kml"]');
  const card = (name) =>
    page.locator('article.card', { has: page.locator('h3', { hasText: name }) }).first();

  // 1. KML without heights.
  await input.setInputFiles({
    name: 'valle.kml',
    mimeType: 'application/vnd.google-earth.kml+xml',
    buffer: Buffer.from(kml),
  });
  const notice = await page.getByRole('group', { name: 'Altitud del relieve' }).innerText();
  await page
    .getByRole('group', { name: 'Altitud del relieve' })
    .screenshot({ path: `${OUT}/t25-sin-altitud.png` });
  // The whole window too, with the notice in view, for the T25 closing set.
  await page.getByRole('group', { name: 'Altitud del relieve' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/t25-sin-altitud-pagina.png` });
  await page.getByRole('button', { name: 'Pedir la altitud' }).click();
  await card('Valle KML (inventada)').waitFor({ timeout: 30_000 });
  const kmlCard = await card('Valle KML (inventada)').innerText();

  // 2. TCX course with heights.
  await input.setInputFiles({
    name: 'subida.tcx',
    mimeType: 'application/xml',
    buffer: Buffer.from(tcx),
  });
  await card('Subida TCX (inventada)').waitFor({ timeout: 10_000 });
  const tcxCard = await card('Subida TCX (inventada)').innerText();

  // 3. An indoor TCX: no positions.
  await input.setInputFiles({
    name: 'rodillo.tcx',
    mimeType: 'application/xml',
    buffer: Buffer.from(indoor),
  });
  const indoorError = await page.locator('.msg.error').innerText();

  return { notice, kmlCard, tcxCard, indoorError, errors };
}

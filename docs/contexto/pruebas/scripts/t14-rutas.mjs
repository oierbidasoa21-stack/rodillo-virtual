// T14 · cálculo de recorridos y CSP (paso 2). Con la build y su CSP, desde la página:
// - pide a BRouter UNA vez el recorrido entre dos puntos inventados de una zona de
//   montaña y comprueba que llega un LineString;
// - comprueba que otro origen (OpenStreetMap) sigue bloqueado por la CSP.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
export default async function run(page) {
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.reload();
  await page.waitForTimeout(800);
  return page.evaluate(async () => {
    const out = {};
    const url =
      'https://brouter.de/brouter?lonlats=0.030000%2C42.640000%7C0.070000%2C42.660000&profile=fastbike&alternativeidx=0&format=geojson';
    const res = await fetch(url);
    const json = await res.json();
    const geom = json.features?.[0]?.geometry;
    out.brouter = {
      status: res.status,
      type: geom?.type,
      points: geom?.coordinates?.length,
      lengthM: Number(json.features?.[0]?.properties?.['track-length']),
    };
    try {
      await fetch('https://tile.openstreetmap.org/0/0/0.png');
      out.otherOrigin = 'NO BLOQUEADO';
    } catch {
      out.otherOrigin = 'bloqueado';
    }
    await new Promise((r) => setTimeout(r, 200));
    out.csp = window.__csp;
    return out;
  });
}

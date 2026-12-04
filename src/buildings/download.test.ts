import { describe, expect, it } from 'vitest';
import { buildingsPlan } from '../domain/buildings/official';
import { fetchOfficialBuildings } from './download';

// An invented 2 km line in France, a few km from the border: only the BD TOPO is asked.
const points = [
  { lon: -1.7, lat: 43.39 },
  { lon: -1.69, lat: 43.39 },
  { lon: -1.68, lat: 43.39 },
];

/** An invented BD TOPO answer with `n` square buildings, ids from `from`. */
function bdtopo(n: number, from = 0) {
  return JSON.stringify({
    features: Array.from({ length: n }, (_, i) => {
      const lon = -1.7 + (from + i) * 0.0003;
      return {
        id: `BATIMENT${from + i}`,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [lon, 43.39],
              [lon + 0.0001, 43.39],
              [lon + 0.0001, 43.3901],
              [lon, 43.3901],
              [lon, 43.39],
            ],
          ],
        },
        properties: { hauteur: 6, etat_de_l_objet: 'En service' },
      };
    }),
  });
}

const ok = (body: string, headers: Record<string, string> = {}) =>
  new Response(body, { status: 200, headers });

describe('official buildings download', () => {
  const plan = buildingsPlan(points);

  it('asks only the BD TOPO here, one request per tile', () => {
    expect(plan.length).toBeGreaterThan(2);
    expect(plan.every((r) => r.source === 'bdtopo')).toBe(true);
  });

  it('reads every tile, keeps a building seen by two tiles once, and reports progress', async () => {
    const progress: number[] = [];
    const r = await fetchOfficialBuildings(points, {
      // Every tile answers the same two buildings: they must be kept once.
      fetch: async () => ok(bdtopo(2)),
      onProgress: (p) => progress.push(p.done),
    });
    expect(r.features.map((f) => f.id)).toEqual(['bdtopo:BATIMENT0', 'bdtopo:BATIMENT1']);
    expect(r.sources).toEqual(['bdtopo']);
    expect(r.failed + r.tooBig).toBe(0);
    expect(progress.at(-1)).toBe(plan.length);
  });

  it('asks for the next page when one comes full', async () => {
    const asked: string[] = [];
    const r = await fetchOfficialBuildings(points.slice(0, 1), {
      limits: { concurrency: 1 },
      fetch: async (url) => {
        asked.push(new URL(url).searchParams.get('STARTINDEX') ?? '');
        // First page full (5 000), second page short.
        return ok(
          new URL(url).searchParams.get('STARTINDEX') === '0' ? bdtopo(5000) : bdtopo(3, 5000),
        );
      },
    });
    expect(asked.slice(0, 2)).toEqual(['0', '5000']);
    expect(r.features.length).toBe(5003);
  });

  it('skips a tile over the size limit or that fails, and goes on with the rest', async () => {
    let n = 0;
    const r = await fetchOfficialBuildings(points, {
      limits: { concurrency: 1, maxBytes: 1000 },
      fetch: async () => {
        n++;
        if (n === 1) return ok('x'.repeat(10), { 'content-length': '50000000' });
        if (n === 2) return new Response('', { status: 500 });
        return ok(bdtopo(1));
      },
    });
    expect(r.tooBig).toBe(1);
    expect(r.failed).toBe(1);
    expect(r.features.length).toBe(1);
  });

  it('stops when cancelled, and says so', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const r = await fetchOfficialBuildings(points, {
      signal: ctrl.signal,
      fetch: async () => ok(bdtopo(1)),
    });
    expect(r.aborted).toBe(true);
    expect(r.features).toEqual([]);
  });
});

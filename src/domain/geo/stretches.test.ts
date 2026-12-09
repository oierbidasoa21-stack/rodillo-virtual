import { describe, expect, it } from 'vitest';
import { kindAt, level3Stretches, sideAt } from './stretches';

/** An invented line between two points, a point every 100 m (distances by hand). */
function line(a: [number, number], b: [number, number], km: number) {
  const n = km * 10;
  return Array.from({ length: n + 1 }, (_, i) => ({
    lon: a[0] + ((b[0] - a[0]) * i) / n,
    lat: a[1] + ((b[1] - a[1]) * i) / n,
    distanceM: i * 100,
  }));
}

describe('level 3 stretches of a route', () => {
  it('knows Spain, France, the border and elsewhere', () => {
    expect(kindAt(-3.7, 40.4)).toBe('es'); // Madrid
    expect(kindAt(2.35, 48.86)).toBe('fr'); // Paris
    expect(kindAt(-1.78, 43.35)).toBe('border'); // the Bidasoa
    expect(kindAt(10, 46.5)).toBe('none'); // the Alps
  });

  it('cuts a ride from Spain into France at the border zone, and keeps the km', () => {
    // An invented ride north from inland Gipuzkoa, over the Bidasoa, into Labourd.
    const s = level3Stretches(line([-1.95, 43.15], [-1.55, 43.48], 60));
    expect(s.map((x) => x.kind)).toEqual(['es', 'border', 'fr']);
    expect(s[0]?.fromM).toBe(0);
    expect(s.at(-1)?.toM).toBe(60_000);
    // Contiguous: each stretch starts where the one before ends.
    for (let i = 1; i < s.length; i++) expect(s[i]?.fromM).toBe(s[i - 1]?.toM);
  });

  it('is one stretch inside one country, and swallows a blip shorter than 200 m', () => {
    expect(level3Stretches(line([-3.8, 40.4], [-3.6, 40.45], 10)).map((x) => x.kind)).toEqual([
      'es',
    ]);
    const pts = line([-3.8, 40.4], [-3.6, 40.45], 2);
    // One invented point "elsewhere" in the middle.
    pts[10] = { ...pts[10]!, lon: 10, lat: 46.5 };
    expect(level3Stretches(pts).map((x) => x.kind)).toEqual(['es']);
  });

  it('says Spain for a border-zone stretch that stays in Spain', () => {
    // An invented ride through Bera (Navarra), 3–5 km from the border: inside both
    // buffers, but it never crosses.
    expect(kindAt(-1.6855, 43.2815)).toBe('border');
    expect(sideAt(-1.6855, 43.2815)).toBe('es');
    expect(
      level3Stretches(line([-1.6925, 43.2775], [-1.6765, 43.2895], 2)).map((x) => x.kind),
    ).toEqual(['es']);
  });

  it('knows the side deep in each country of the overlap', () => {
    expect(sideAt(-1.75, 43.25)).toBe('es'); // invented point south of Bera
    expect(sideAt(-1.6, 43.4)).toBe('fr'); // invented point in Labourd
  });
});

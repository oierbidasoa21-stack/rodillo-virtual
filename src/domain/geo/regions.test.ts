import { describe, expect, it } from 'vitest';
import { REGION_RINGS } from './regionData';
import { inRing, level3Sources, regionsAt } from './regions';

/** A box of about 1 km around a point. */
const around = (lon: number, lat: number) => ({
  west: lon - 0.006,
  south: lat - 0.0045,
  east: lon + 0.006,
  north: lat + 0.0045,
});

describe('regions', () => {
  it('tests points against a ring (unit square, hand-made)', () => {
    const square = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ] as const;
    expect(inRing(0.5, 0.5, square)).toBe(true);
    expect(inRing(1.5, 0.5, square)).toBe(false);
    expect(inRing(-0.1, 0.9, square)).toBe(false);
  });

  it('places public reference points in their regions', () => {
    expect(regionsAt(-3.7038, 40.4168)).toEqual(['es', 'catastro']); // Madrid
    expect(regionsAt(2.3522, 48.8566)).toEqual(['fr']); // Paris
    expect(regionsAt(-1.685, 43.281)).toContain('navarra'); // Bera
    expect(regionsAt(-1.789, 43.339)).toContain('gipuzkoa'); // Irún
    expect(regionsAt(-2.935, 43.263)).toContain('bizkaia'); // Bilbao
    expect(regionsAt(-2.672, 42.847)).toContain('araba'); // Vitoria-Gasteiz
    expect(regionsAt(-9.139, 38.722)).toEqual([]); // Lisbon
    expect(regionsAt(-5, 45)).toEqual([]); // Bay of Biscay
    expect(regionsAt(9.19, 45.46)).toEqual([]); // Milan
  });

  it('reaches across the border: towns on the Bidasoa get both countries', () => {
    // Natural Earth puts Irún in France; the 5 km margin keeps both sides asked.
    expect(regionsAt(-1.774, 43.358)).toEqual(expect.arrayContaining(['es', 'fr'])); // Hendaye
    expect(regionsAt(-1.789, 43.339)).toEqual(expect.arrayContaining(['es', 'fr'])); // Irún
    // Urrugne, 3 km inside France: French services only.
    expect(regionsAt(-1.699, 43.363)).toContain('fr');
  });

  it('keeps every outline closed and the file small', () => {
    let points = 0;
    for (const rings of Object.values(REGION_RINGS)) {
      for (const ring of rings) {
        expect(ring[0]).toEqual(ring[ring.length - 1]);
        points += ring.length;
      }
    }
    expect(points).toBeLessThan(5000);
  });
});

describe('level 3 sources for a box', () => {
  it('Madrid: Spanish orthophoto and elevation, state Catastro', () => {
    expect(level3Sources(around(-3.7038, 40.4168))).toEqual({
      ortho: ['pnoa'],
      elevation: ['ign-es'],
      buildings: ['catastro'],
    });
  });

  it('Paris: Géoplateforme for everything', () => {
    expect(level3Sources(around(2.3522, 48.8566))).toEqual({
      ortho: ['geoplateforme'],
      elevation: ['ign-fr'],
      buildings: ['bdtopo'],
    });
  });

  it('Bera (Navarra, 10 km from France): the foral cadastre, never the state one', () => {
    const s = level3Sources(around(-1.685, 43.281));
    expect(s.buildings).toContain('navarra');
    expect(s.buildings).not.toContain('catastro');
  });

  it('Irún on the border: both countries, Gipuzkoa for Spanish buildings', () => {
    const s = level3Sources(around(-1.789, 43.339));
    expect(s.ortho).toEqual(['pnoa', 'geoplateforme']);
    expect(s.elevation).toEqual(['ign-es', 'ign-fr']);
    expect(s.buildings).toEqual(expect.arrayContaining(['gipuzkoa', 'bdtopo']));
    expect(s.buildings).not.toContain('catastro');
  });

  it('near a foral limit, both cadastres: Viana (Navarra, 2 km from Logroño)', () => {
    const s = level3Sources(around(-2.372, 42.515));
    expect(s.buildings).toEqual(expect.arrayContaining(['catastro', 'navarra']));
  });

  it('Bilbao and Vitoria: their foral cadastres', () => {
    expect(level3Sources(around(-2.935, 43.263)).buildings).toEqual(['bizkaia']);
    expect(level3Sources(around(-2.672, 42.847)).buildings).toEqual(['araba']);
  });

  it('Lisbon: nothing, the landscape stays as levels 1 and 2', () => {
    expect(level3Sources(around(-9.139, 38.722))).toEqual({
      ortho: [],
      elevation: [],
      buildings: [],
    });
  });
});

import { describe, expect, it } from 'vitest';
import { lonLatToUtm, utmToLonLat } from '../geo/utm';
import {
  BUILDING_ATTRIBUTION,
  BUILDING_FORMAT,
  BUILDING_ORIGINS,
  OFFICIAL_BUILDINGS,
  buildingUrl,
  buildingsPlan,
  pageIsFull,
  utmBox,
} from './official';
import { mergeBuildings } from './merge';
import { normaliseUse, parseGeoJsonBuildings, parseGmlBuildings } from './parse';

// All the buildings below are invented: a 20 × 10 m block near an invented spot.
const at = lonLatToUtm(-1.79, 43.34);
const square = (x: number, y: number, w = 20, h = 10) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y],
];
const posList = (pts: number[][]) => pts.map(([x, y]) => `${x} ${y}`).join(' ');

/** An invented Catastro answer: two parts of one building and a courtyard with no floors. */
const catastroGml = `<?xml version="1.0"?><gml:FeatureCollection>
<gml:featureMember><bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.0000001AA0000A_part1">
 <gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="5">${posList(square(at.x, at.y))}</gml:posList></gml:LinearRing></gml:exterior>
 <gml:interior><gml:LinearRing><gml:posList>${posList(square(at.x + 5, at.y + 2, 4, 4))}</gml:posList></gml:LinearRing></gml:interior>
 <bu-ext2d:numberOfFloorsAboveGround>6</bu-ext2d:numberOfFloorsAboveGround>
</bu-ext2d:BuildingPart></gml:featureMember>
<gml:featureMember><bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.0000001AA0000A_part2">
 <gml:exterior><gml:LinearRing><gml:posList>${posList(square(at.x + 20, at.y, 5, 10))}</gml:posList></gml:LinearRing></gml:exterior>
 <bu-ext2d:numberOfFloorsAboveGround>12</bu-ext2d:numberOfFloorsAboveGround>
</bu-ext2d:BuildingPart></gml:featureMember>
<gml:featureMember><bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.0000001AA0000A_part3">
 <gml:exterior><gml:LinearRing><gml:posList>${posList(square(at.x, at.y + 20, 5, 5))}</gml:posList></gml:LinearRing></gml:exterior>
 <bu-ext2d:numberOfFloorsAboveGround>0</bu-ext2d:numberOfFloorsAboveGround>
</bu-ext2d:BuildingPart></gml:featureMember>
</gml:FeatureCollection>`;

/** An invented Gipuzkoa answer: estimated height, floors and two uses with their shares. */
const gipuzkoaGml = `<wfs:FeatureCollection>
<wfs:member><bu-ext2d:Building gml:id="ES.GFA.BU.1">
 <bu-base:heightAboveGround><bu-base:HeightAboveGround><bu-base:status xlink:href="x/estimated"/><bu-base:value uom="m">26</bu-base:value></bu-base:HeightAboveGround></bu-base:heightAboveGround>
 <bu-base:currentUse><bu-base:CurrentUse><bu-base:currentUse xlink:href="http://inspire.ec.europa.eu/codelist/CurrentUseValue/commerceAndServices"/><bu-base:percentage>19</bu-base:percentage></bu-base:CurrentUse></bu-base:currentUse>
 <bu-base:currentUse><bu-base:CurrentUse><bu-base:currentUse xlink:href="http://inspire.ec.europa.eu/codelist/CurrentUseValue/collectiveResidence"/><bu-base:percentage>81</bu-base:percentage></bu-base:CurrentUse></bu-base:currentUse>
 <bu-base:numberOfFloorsAboveGround xsi:nil="false">8</bu-base:numberOfFloorsAboveGround>
 <gml:Polygon srsName="EPSG:25830"><gml:exterior><gml:LinearRing><gml:posList>${posList(square(at.x, at.y))}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon>
</bu-ext2d:Building></wfs:member>
<wfs:member><bu-ext2d:Building gml:id="ES.GFA.BU.2">
 <bu-base:numberOfFloorsAboveGround xsi:nil="true" nilReason="unknown"/>
</bu-ext2d:Building></wfs:member>
</wfs:FeatureCollection>`;

describe('official buildings: GML readers', () => {
  it('reads the Catastro parts with their floors and holes, and leaves out the courtyard', () => {
    const b = parseGmlBuildings(catastroGml, 'catastro');
    expect(b.map((f) => f.id)).toEqual([
      'catastro:ES.SDGC.BU.0000001AA0000A_part1',
      'catastro:ES.SDGC.BU.0000001AA0000A_part2',
    ]);
    expect(b[0]?.tags).toEqual({ building: 'yes', 'building:levels': '6' });
    expect(b[1]?.tags['building:levels']).toBe('12');
    expect(b[0]?.polygons[0]?.holes.length).toBe(1);
    // Back to lon/lat, the first corner is the invented spot (to ~0.1 m).
    const [lon, lat] = b[0]?.polygons[0]?.outer ?? [];
    expect(lon).toBeCloseTo(-1.79, 5);
    expect(lat).toBeCloseTo(43.34, 5);
    // Closed ring: 5 points, the last equal to the first.
    expect(b[0]?.polygons[0]?.outer.length).toBe(10);
  });

  it('reads Gipuzkoa: its height, its floors, the use with the largest share; none without footprint', () => {
    const b = parseGmlBuildings(gipuzkoaGml, 'gipuzkoa');
    expect(b.length).toBe(1);
    expect(b[0]?.tags).toEqual({ building: 'residential', height: '26', 'building:levels': '8' });
  });
});

describe('official buildings: GeoJSON readers', () => {
  const utmPoly = { type: 'Polygon', coordinates: [square(at.x, at.y)] };
  const utmCrs = { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::25830' } };
  const ll = utmToLonLat(at.x, at.y);
  const lonLatPoly = {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [ll.lon, ll.lat, 50],
          [ll.lon + 0.0002, ll.lat, 50],
          [ll.lon + 0.0002, ll.lat + 0.0001, 50],
          [ll.lon, ll.lat + 0.0001, 50],
          [ll.lon, ll.lat, 50],
        ],
      ],
    ],
  };

  it('Navarra and Araba: EPSG:25830, height above ground, floors and use', () => {
    // Invented features with Navarra's real nesting (checked on 2026-12-09).
    const inspireUse = (code: string) => ({
      '@dataType': 'currentUse',
      CurrentUse: {
        currentUse: { '@href': `http://inspire.ec.europa.eu/codelist/CurrentUseValue/${code}` },
        percentage: 100,
      },
    });
    const condition = (code: string) => ({
      '@href': `http://inspire.ec.europa.eu/codelist/ConditionOfConstructionValue/${code}`,
    });
    const nested = (m: number) => ({ HeightAboveGround: { value: { value: m, '@uom': 'm' } } });
    const nav = parseGeoJsonBuildings(
      {
        crs: utmCrs,
        features: [
          {
            id: 'n1',
            geometry: utmPoly,
            properties: {
              heightAboveGround: nested(9),
              numberOfFloorsAboveGround: 3,
              currentUse: inspireUse('residential'),
              conditionOfConstruction: condition('functional'),
            },
          },
          {
            // A one-storey factory: Navarra says 3 m (1 × 3), far too low for a nave.
            id: 'n2',
            geometry: utmPoly,
            properties: {
              heightAboveGround: nested(3),
              numberOfFloorsAboveGround: 1,
              currentUse: inspireUse('industrial'),
              conditionOfConstruction: condition('functional'),
            },
          },
          {
            id: 'n3',
            geometry: utmPoly,
            properties: {
              heightAboveGround: nested(0),
              numberOfFloorsAboveGround: 0,
              currentUse: inspireUse('ancillary'),
              conditionOfConstruction: condition('ruin'),
            },
          },
        ],
      },
      'navarra',
    );
    // The height is only floors × 3 there: the floors decide, the use is read.
    expect(nav[0]?.tags).toEqual({ building: 'residential', 'building:levels': '3' });
    // No floors for the factory: the world uses the typical height of a nave (approximate).
    expect(nav[1]?.tags).toEqual({ building: 'industrial' });
    expect(nav).toHaveLength(2);
    expect(nav[0]?.polygons[0]?.outer[0]).toBeCloseTo(-1.79, 5);
    const ara = parseGeoJsonBuildings(
      {
        crs: utmCrs,
        features: [
          {
            id: 'a1',
            geometry: utmPoly,
            properties: {
              heightAboveGround: 18,
              numberOfFloorsAboveGround: 6,
              currentUse: 'trade',
            },
          },
        ],
      },
      'araba',
    );
    expect(ara[0]?.id).toBe('araba:a1');
    expect(ara[0]?.tags).toEqual({ building: 'commercial', height: '18', 'building:levels': '6' });
  });

  it('Bizkaia: lon/lat, floors and its numeric use codes; no height when it has none', () => {
    const b = parseGeoJsonBuildings(
      {
        features: [
          {
            id: 7,
            geometry: { type: 'Polygon', coordinates: lonLatPoly.coordinates[0] },
            properties: { numberOfFloorsAboveGround: 9, hag_value1: null, currentUse_code1: '4_3' },
          },
        ],
      },
      'bizkaia',
    );
    expect(b[0]?.tags).toEqual({ building: 'public', 'building:levels': '9' });
    expect(b[0]?.polygons[0]?.outer[0]).toBeCloseTo(ll.lon, 6);
  });

  it('BD TOPO: height in metres, French use, only buildings in service', () => {
    const b = parseGeoJsonBuildings(
      {
        features: [
          {
            id: 'BATIMENT1',
            geometry: lonLatPoly,
            properties: {
              hauteur: 7.94,
              nombre_d_etages: 2,
              usage_1: 'Résidentiel',
              etat_de_l_objet: 'En service',
            },
          },
          {
            id: 'BATIMENT2',
            geometry: lonLatPoly,
            properties: { hauteur: 5, usage_1: 'Annexe', etat_de_l_objet: 'En projet' },
          },
        ],
      },
      'bdtopo',
    );
    expect(b.map((f) => f.id)).toEqual(['bdtopo:BATIMENT1']);
    expect(b[0]?.tags).toEqual({ building: 'residential', height: '7.9', 'building:levels': '2' });
  });

  it('leaves out features without a usable footprint, and answers that are not GeoJSON', () => {
    expect(
      parseGeoJsonBuildings(
        { features: [{ geometry: { type: 'Point', coordinates: [0, 0] } }] },
        'bdtopo',
      ),
    ).toEqual([]);
    expect(parseGeoJsonBuildings('nonsense', 'navarra')).toEqual([]);
  });

  it('maps the uses of every service to the same few', () => {
    expect(
      normaliseUse('http://inspire.ec.europa.eu/codelist/CurrentUseValue/individualResidence'),
    ).toBe('residential');
    expect(normaliseUse('1  ')).toBe('residential');
    expect(normaliseUse('4_1')).toBe('office');
    expect(normaliseUse('Agricole')).toBe('agricultural');
    expect(normaliseUse('Indifférencié')).toBeNull();
    expect(normaliseUse('')).toBeNull();
  });
});

describe('official buildings: plan and requests', () => {
  /** An invented 1 km line due east from a point. */
  const line = (lon: number, lat: number) =>
    Array.from({ length: 11 }, (_, i) => ({
      lat,
      lon: lon + (i * 100) / (111_195 * Math.cos((lat * Math.PI) / 180)),
    }));
  const sources = (lon: number, lat: number) =>
    [...new Set(buildingsPlan(line(lon, lat)).map((r) => r.source))].sort();

  it('asks each place its own service, both near a border', () => {
    expect(sources(-3.706, 40.416)).toEqual(['catastro']); // Madrid
    expect(sources(-2.936, 43.262)).toEqual(['bizkaia']); // Bilbao
    expect(sources(-2.672, 42.846)).toEqual(['araba']); // Vitoria-Gasteiz
    expect(sources(-1.786, 43.342)).toEqual(['bdtopo', 'gipuzkoa']); // Irún, by France
    expect(sources(-1.68, 43.28)).toEqual(expect.arrayContaining(['navarra'])); // Bera
    expect(sources(10, 46.5)).toEqual([]); // the Alps: OpenStreetMap stays
  });

  it('cuts the corridor into zoom 15 tiles, few for a short line', () => {
    const plan = buildingsPlan(line(-3.706, 40.416));
    expect(plan.every((r) => r.tile.z === OFFICIAL_BUILDINGS.z)).toBe(true);
    expect(plan.length).toBeLessThanOrEqual(6);
  });

  it('projects a tile to the EPSG:25830 box that holds its four corners', () => {
    const b = utmBox({ west: -1.8, east: -1.79, south: 43.33, north: 43.34 });
    const sw = lonLatToUtm(-1.8, 43.33);
    const ne = lonLatToUtm(-1.79, 43.34);
    expect(b.minX).toBeLessThanOrEqual(sw.x + 0.1);
    expect(b.minY).toBeLessThanOrEqual(sw.y + 0.1);
    expect(b.maxX).toBeGreaterThanOrEqual(ne.x - 0.1);
    expect(b.maxY).toBeGreaterThanOrEqual(ne.y - 0.1);
  });

  it('builds each URL with its box, CRS and page, on the listed origins', () => {
    const [req] = buildingsPlan(line(-1.786, 43.342)).filter((r) => r.source === 'gipuzkoa');
    if (!req) throw new Error('no Gipuzkoa request');
    const u = new URL(buildingUrl(req, 1));
    expect(BUILDING_ORIGINS).toContain(u.origin);
    // Gipuzkoa ignores a box without its CRS.
    expect(u.searchParams.get('bbox')).toMatch(/,urn:ogc:def:crs:EPSG::25830$/);
    expect(u.searchParams.get('startIndex')).toBe('10000');
    for (const source of ['catastro', 'navarra', 'araba', 'bizkaia', 'bdtopo'] as const) {
      const url = new URL(buildingUrl({ source, tile: req.tile }));
      expect(BUILDING_ORIGINS).toContain(url.origin);
      expect(BUILDING_ATTRIBUTION[source]).toBeTruthy();
      expect(['gml', 'geojson']).toContain(BUILDING_FORMAT[source]);
    }
    expect(
      new URL(buildingUrl({ source: 'bdtopo', tile: req.tile })).searchParams.get('BBOX'),
    ).toMatch(/,CRS:84$/);
  });

  it('knows when to ask for the next page', () => {
    expect(pageIsFull('bizkaia', { exceededTransferLimit: true }, 1000)).toBe(true);
    expect(pageIsFull('bizkaia', {}, 1000)).toBe(false);
    expect(pageIsFull('bdtopo', {}, 5000)).toBe(true);
    expect(pageIsFull('bdtopo', {}, 4999)).toBe(false);
    expect(pageIsFull('catastro', null, 99_999)).toBe(false);
  });
});

describe('official and OpenStreetMap buildings together', () => {
  /** An invented square footprint of `d` degrees from a corner, as stored. */
  const sq = (lon: number, lat: number, d = 0.0002) => ({
    outer: [lon, lat, lon + d, lat, lon + d, lat + d, lon, lat + d, lon, lat],
    holes: [],
  });
  const b = (id: string, lon: number, lat: number, d?: number) => ({
    id,
    kind: 'building' as const,
    tags: { building: 'yes' },
    polygons: [sq(lon, lat, d)],
  });
  const wood = {
    id: 'w9',
    kind: 'wood' as const,
    tags: { natural: 'wood' },
    polygons: [sq(-1.79, 43.34, 0.01)],
  };

  it('drops an OpenStreetMap building where an official one stands, keeps the others and the woods', () => {
    const official = [b('gipuzkoa:1', -1.79, 43.34)];
    const osm = [
      b('w1', -1.79001, 43.34001), // the same building, mapped a metre off
      b('w2', -1.795, 43.345), // a building the cadastre does not have
      wood,
    ];
    expect(mergeBuildings(official, osm).map((f) => f.id)).toEqual(['gipuzkoa:1', 'w2', 'w9']);
  });

  it('drops a small OpenStreetMap building inside an official one, and a big one round it', () => {
    const official = [b('navarra:1', -1.79, 43.34)];
    const inside = b('w3', -1.78995, 43.33995 + 0.0001, 0.00005);
    const round = b('w4', -1.7901, 43.3399, 0.0004);
    expect(mergeBuildings(official, [inside, round]).map((f) => f.id)).toEqual(['navarra:1']);
  });

  it('between two services, the first listed wins; the parts of one service all stay', () => {
    const parts = [b('catastro:p1', -1.79, 43.34), b('catastro:p2', -1.79, 43.34, 0.0001)];
    const other = b('bdtopo:B1', -1.79, 43.34);
    expect(mergeBuildings([...parts, other], []).map((f) => f.id)).toEqual([
      'catastro:p1',
      'catastro:p2',
    ]);
  });
});

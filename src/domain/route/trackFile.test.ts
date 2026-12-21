import { describe, expect, it } from 'vitest';
import { parseTrackFile, trackFormat } from './trackFile';

// Invented points near an invented spot; nothing real.
const kml = (coords: string, extra = '') =>
  `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Doc</name><Placemark><name>Vuelta &amp; media</name>${extra}<LineString><coordinates>${coords}</coordinates></LineString></Placemark></Document></kml>`;

const tcxPoint = (lat: number | null, lon: number | null, alt?: number) =>
  `<Trackpoint><Time>2026-01-01T10:00:00Z</Time>${
    lat === null || lon === null
      ? ''
      : `<Position><LatitudeDegrees>${lat}</LatitudeDegrees><LongitudeDegrees>${lon}</LongitudeDegrees></Position>`
  }${alt === undefined ? '' : `<AltitudeMeters>${alt}</AltitudeMeters>`}</Trackpoint>`;

describe('trackFormat', () => {
  it('tells the three formats by their root element', () => {
    expect(trackFormat('<?xml version="1.0"?><gpx version="1.1">')).toBe('gpx');
    expect(trackFormat('<kml xmlns="x">')).toBe('kml');
    expect(trackFormat('<TrainingCenterDatabase xmlns="x">')).toBe('tcx');
    expect(trackFormat('<html>')).toBeNull();
  });
});

describe('parseTrackFile', () => {
  it('reads a KML line with heights and the placemark name', () => {
    const r = parseTrackFile(kml('-0.5,42.8,700 -0.49,42.81,720\n-0.48,42.82,750'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.format).toBe('kml');
    expect(r.value.name).toBe('Vuelta & media');
    expect(r.value.points).toEqual([
      { lat: 42.8, lon: -0.5, ele: 700 },
      { lat: 42.81, lon: -0.49, ele: 720 },
      { lat: 42.82, lon: -0.48, ele: 750 },
    ]);
    expect(r.value.hasHeights).toBe(true);
  });

  it('takes a KML whose heights are all 0 as one without heights', () => {
    const r = parseTrackFile(kml('-0.5,42.8,0 -0.49,42.81,0'));
    expect(r.ok && r.value.hasHeights).toBe(false);
    expect(r.ok && r.value.points.every((p) => p.ele === null)).toBe(true);
  });

  it('reads a gx:Track', () => {
    const text = `<kml><Placemark><gx:Track><gx:coord>-0.5 42.8 700</gx:coord><gx:coord>-0.49 42.81 710</gx:coord></gx:Track></Placemark></kml>`;
    const r = parseTrackFile(text);
    expect(r.ok && r.value.points.length).toBe(2);
  });

  it('reads a TCX course, leaving out points without a position', () => {
    const text = `<TrainingCenterDatabase><Courses><Course><Name>Subida</Name><Track>${tcxPoint(42.8, -0.5, 700)}${tcxPoint(null, null, 705)}${tcxPoint(42.81, -0.49, 720)}</Track></Course></Courses></TrainingCenterDatabase>`;
    const r = parseTrackFile(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.format).toBe('tcx');
    expect(r.value.name).toBe('Subida');
    expect(r.value.points).toEqual([
      { lat: 42.8, lon: -0.5, ele: 700 },
      { lat: 42.81, lon: -0.49, ele: 720 },
    ]);
  });

  it('explains a TCX from an indoor ride, which has no positions', () => {
    const text = `<TrainingCenterDatabase><Activities><Activity>${tcxPoint(null, null)}${tcxPoint(null, null)}</Activity></Activities></TrainingCenterDatabase>`;
    const r = parseTrackFile(text);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0]).toMatch(/rodillo/);
  });

  it('reads a GPX without heights instead of refusing it', () => {
    const text = `<gpx><trk><trkseg><trkpt lat="42.8" lon="-0.5"/><trkpt lat="42.81" lon="-0.49"/></trkseg></trk></gpx>`;
    const r = parseTrackFile(text);
    expect(r.ok && r.value.hasHeights).toBe(false);
  });

  it('refuses anything else', () => {
    const r = parseTrackFile('hola');
    expect(r.ok).toBe(false);
  });
});

import type { ParseResult } from '../zones/athleteConfig';
import { type GpxPoint, type GpxTrack, parseGpx } from './gpx';

/**
 * Route files the app imports (T25): GPX, KML (Google Earth, My Maps) and TCX (Garmin
 * courses and activities). Small purpose-built readers: `domain/` runs in Node, which has
 * no DOMParser. A file without heights is read too (`hasHeights` false): the view then
 * asks the relief for them, and says so.
 */
export type TrackFormat = 'gpx' | 'kml' | 'tcx';

export interface TrackFile extends GpxTrack {
  format: TrackFormat;
  /** Whether the file brought heights; without them there is no gradient. */
  hasHeights: boolean;
}

/** Which format the text is, by its root element; null if none of the three. */
export function trackFormat(text: string): TrackFormat | null {
  if (/<gpx[\s>]/i.test(text)) return 'gpx';
  if (/<kml[\s>]/i.test(text)) return 'kml';
  if (/<TrainingCenterDatabase[\s>]/i.test(text)) return 'tcx';
  return null;
}

const NO_POINTS: Record<TrackFormat, string> = {
  gpx: 'El GPX no tiene puntos de recorrido (trkpt ni rtept).',
  kml: 'El KML no tiene ninguna línea (LineString ni gx:Track).',
  tcx: 'El TCX no tiene puntos con posición: una salida en rodillo no la lleva.',
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (t: string) =>
  t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITIES[e] ?? '')
    .trim();

const num = (s: string | undefined) => {
  const v = Number(s);
  return s !== undefined && s.trim() !== '' && Number.isFinite(v) ? v : null;
};

const valid = (p: GpxPoint) => Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/** «lon,lat[,alt]» tuples separated by spaces, as in <coordinates>. */
function kmlCoordinates(block: string): GpxPoint[] {
  const out: GpxPoint[] = [];
  for (const tuple of block.trim().split(/\s+/)) {
    const [lon, lat, alt] = tuple.split(',').map((x) => num(x));
    if (lon == null || lat == null) continue;
    // Many KML files carry 0 for «no height»: a whole line at 0 m is taken as none.
    out.push({ lat, lon, ele: alt ?? null });
  }
  return out;
}

function parseKml(text: string): { name: string | null; points: GpxPoint[] } {
  const points: GpxPoint[] = [];
  // The lines, in order; a gx:Track's points are «lon lat alt» in <gx:coord>.
  for (const m of text.matchAll(/<LineString\b[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/gi))
    points.push(...kmlCoordinates(m[1] ?? ''));
  if (!points.length) {
    for (const m of text.matchAll(/<gx:coord>([^<]+)<\/gx:coord>/gi)) {
      const [lon, lat, alt] = (m[1] ?? '').trim().split(/\s+/).map(num);
      if (lon != null && lat != null) points.push({ lat, lon, ele: alt ?? null });
    }
  }
  if (points.length && points.every((p) => p.ele === null || p.ele === 0)) {
    for (const p of points) p.ele = null;
  }
  const name =
    /<Placemark\b[\s\S]*?<name>([\s\S]*?)<\/name>/i.exec(text)?.[1] ??
    /<name>([\s\S]*?)<\/name>/i.exec(text)?.[1];
  return { name: name ? decode(name) || null : null, points };
}

function parseTcx(text: string): { name: string | null; points: GpxPoint[] } {
  const points: GpxPoint[] = [];
  for (const m of text.matchAll(/<Trackpoint\b[^>]*>([\s\S]*?)<\/Trackpoint>/gi)) {
    const body = m[1] ?? '';
    const lat = num(/<LatitudeDegrees>([^<]+)</i.exec(body)?.[1]);
    const lon = num(/<LongitudeDegrees>([^<]+)</i.exec(body)?.[1]);
    if (lat === null || lon === null) continue;
    points.push({ lat, lon, ele: num(/<AltitudeMeters>([^<]+)</i.exec(body)?.[1]) });
  }
  // A course has a name; an activity only its start time.
  const name = /<Course\b[\s\S]*?<Name>([\s\S]*?)<\/Name>/i.exec(text)?.[1] ?? null;
  return { name: name ? decode(name) || null : null, points };
}

/** Reads a GPX, KML or TCX route. Heights may be missing: see `hasHeights`. */
export function parseTrackFile(text: string): ParseResult<TrackFile> {
  const format = trackFormat(text);
  if (!format) {
    return { ok: false, errors: ['El archivo no es un GPX, un KML ni un TCX.'] };
  }
  let read: { name: string | null; points: GpxPoint[] };
  if (format === 'gpx') {
    const gpx = parseGpx(text, { allowNoHeights: true });
    if (!gpx.ok) return gpx;
    read = gpx.value;
  } else {
    read = format === 'kml' ? parseKml(text) : parseTcx(text);
  }
  const points = read.points.filter(valid);
  if (!points.length) return { ok: false, errors: [NO_POINTS[format]] };
  if (points.length < 2) {
    return { ok: false, errors: ['La ruta necesita al menos 2 puntos válidos.'] };
  }
  return {
    ok: true,
    value: {
      format,
      name: read.name,
      points,
      hasHeights: points.some((p) => p.ele !== null),
    },
  };
}

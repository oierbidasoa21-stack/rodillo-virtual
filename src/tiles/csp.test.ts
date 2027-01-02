import { describe, expect, it } from 'vitest';
import conf from '../../docker/security-headers.conf?raw';
import { BUILDING_ORIGINS } from '../domain/buildings/official';
import { OVERPASS_URL } from '../domain/osm/query';
import { BROUTER_URL } from '../domain/route/routing';
import { GOOGLE_ORIGINS } from './google';
import { ORTHO_SOURCES, RELIEF_SOURCES, TILE_SOURCES } from './sources';

const policy = /Content-Security-Policy "([^"]+)"/.exec(conf)?.[1] ?? '';
const directive = (name: string) =>
  policy
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .find(([n]) => n === name)
    ?.slice(1) ?? [];

describe('CSP and external servers', () => {
  it('lets the app talk to its own origin, the tile servers, BRouter, Overpass, the building services and Cesium ion with Google (T27), nobody else (plus its own blobs)', () => {
    const origins = [
      ...new Set(
        [
          ...Object.values(TILE_SOURCES),
          ...Object.values(ORTHO_SOURCES),
          ...Object.values(RELIEF_SOURCES),
        ].map((s) => new URL(s.url({ z: 15, x: 0, y: 0 })).origin),
      ),
    ];
    const routing = new URL(BROUTER_URL).origin;
    const osm = new URL(OVERPASS_URL).origin;
    const all = new Set([...origins, routing, osm, ...BUILDING_ORIGINS, ...GOOGLE_ORIGINS]);
    // blob: is the page's own images packed in a .glb (Google's tiles), not a server.
    expect(directive('connect-src').sort()).toEqual(["'self'", 'blob:', ...all].sort());
  });

  it('keeps images and scripts closed: tiles arrive as blobs through fetch', () => {
    expect(directive('img-src')).toEqual(["'self'", 'data:', 'blob:']);
    expect(directive('script-src')).toEqual(["'self'"]);
    expect(directive('default-src')).toEqual(["'self'"]);
  });

  it("lets workers start from blobs, as the Draco decoder of Google's tiles does (T27), and nothing more", () => {
    // The decoder is the plain JavaScript build: no WebAssembly, so script-src stays closed.
    expect(directive('worker-src')).toEqual(["'self'", 'blob:']);
  });
});

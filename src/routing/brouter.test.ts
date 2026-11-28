import { describe, expect, it } from 'vitest';
import { fetchRoute } from './brouter';

const a = { lon: 0.03, lat: 42.64 };
const b = { lon: 0.07, lat: 42.66 };
const answer = JSON.stringify({
  features: [
    {
      geometry: {
        type: 'LineString',
        coordinates: [
          [0.03, 42.64, 1],
          [0.07, 42.66, 2],
        ],
      },
    },
  ],
});

describe('BRouter client', () => {
  it('asks once and returns the road line', async () => {
    const calls: string[] = [];
    const r = await fetchRoute([a, b], {
      fetch: async (url) => {
        calls.push(url);
        return new Response(answer);
      },
    });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]!).host).toBe('brouter.de');
    expect(r).toEqual({ ok: true, line: [a, b] });
  });

  it('passes on what BRouter says when it cannot route, and never retries', async () => {
    let calls = 0;
    const r = await fetchRoute([a, b], {
      fetch: async () => {
        calls++;
        return new Response('from-position not mapped in existing datafile', { status: 400 });
      },
    });
    expect(calls).toBe(1);
    expect(r).toEqual({
      ok: false,
      error: 'El servicio de rutas dice: from-position not mapped in existing datafile',
    });
  });

  it('explains network failures, cancellations and bad input without asking', async () => {
    const offline = await fetchRoute([a, b], { fetch: () => Promise.reject(new TypeError('x')) });
    expect(offline.ok).toBe(false);
    const ctrl = new AbortController();
    ctrl.abort();
    const cancelled = await fetchRoute([a, b], {
      signal: ctrl.signal,
      fetch: () => Promise.reject(new DOMException('Aborted', 'AbortError')),
    });
    expect(cancelled).toEqual({ ok: false, error: 'Cálculo cancelado.' });
    let called = false;
    const tooFew = await fetchRoute([a], {
      fetch: async () => {
        called = true;
        return new Response(answer);
      },
    });
    expect(tooFew.ok).toBe(false);
    expect(called).toBe(false);
  });

  it('rejects an answer that is not GeoJSON', async () => {
    const r = await fetchRoute([a, b], { fetch: async () => new Response('<html>busy</html>') });
    expect(r.ok).toBe(false);
  });
});

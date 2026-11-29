import { describe, expect, it } from 'vitest';
import { fetchOsm } from './overpass';

const route = [
  { lat: 42.64, lon: 0.03 },
  { lat: 42.65, lon: 0.04 },
];
const answer = JSON.stringify({
  elements: [{ type: 'node', id: 1, lat: 42.645, lon: 0.035, tags: { natural: 'tree' } }],
});

describe('Overpass client', () => {
  it('posts the query once to overpass-api.de and returns the objects', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const r = await fetchOsm(route, {
      fetch: async (url, init) => {
        calls.push({ url, init });
        return new Response(answer);
      },
    });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]!.url).host).toBe('overpass-api.de');
    expect(calls[0]!.init.method).toBe('POST');
    const data = (calls[0]!.init.body as URLSearchParams).get('data') ?? '';
    expect(data).toContain('around:600,42.64000,0.03000,42.65000,0.04000');
    expect(r).toMatchObject({ ok: true, bytes: answer.length, features: [{ id: 'n1' }] });
  });

  it('does not retry when the server is busy, and says so', async () => {
    let calls = 0;
    const r = await fetchOsm(route, {
      fetch: async () => {
        calls++;
        return new Response('', { status: 429 });
      },
    });
    expect(calls).toBe(1);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('ocupado') });
  });

  it('reports no connection and cancelling apart', async () => {
    const offline = await fetchOsm(route, {
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    expect(offline).toMatchObject({ ok: false, error: expect.stringContaining('sin conexión') });
    const ctrl = new AbortController();
    ctrl.abort();
    const cancelled = await fetchOsm(route, {
      signal: ctrl.signal,
      fetch: () => Promise.reject(new DOMException('aborted', 'AbortError')),
    });
    expect(cancelled).toEqual({ ok: false, error: 'Descarga cancelada.' });
  });
});

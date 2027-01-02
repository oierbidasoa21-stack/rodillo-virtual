import { describe, expect, it } from 'vitest';
import { describeGoogleFailure } from './googleFailure';

const url =
  'https://tile.googleapis.com/v1/3dtiles/root.json?key=CLAVE-SECRETA&session=SESION-SECRETA';

describe('the Google landscape failure notice (T27)', () => {
  it('says in Spanish what went wrong for the known codes', () => {
    const tileset = (s: number) =>
      `TilesRenderer: Failed to load tileset "${url}" with status ${s} : x`;
    expect(describeGoogleFailure(tileset(401))).toMatch(/rechazado el token/);
    expect(describeGoogleFailure(tileset(403))).toMatch(/rechazado el token/);
    expect(describeGoogleFailure(tileset(404))).toMatch(/no está añadido a tu cuenta/);
    expect(describeGoogleFailure(tileset(429))).toMatch(/límite de peticiones/);
    expect(
      describeGoogleFailure('CesiumIonAuthPlugin: Failed to load data with error code 401'),
    ).toMatch(/rechazado el token/);
    expect(describeGoogleFailure('TypeError: Failed to fetch')).toMatch(/no hay conexión/);
  });

  it('gives only the status code for other errors, and never an address, key or session', () => {
    const text = describeGoogleFailure(
      `Failed to load tileset "${url}" with status 500 : Server Error`,
    );
    expect(text).toBe('el servidor ha respondido con el código 500');
    for (const s of [401, 404, 429, 500, 502]) {
      const t = describeGoogleFailure(`Failed to load tileset "${url}" with status ${s}`);
      expect(t).not.toMatch(/https?:|googleapis|cesium\.com|CLAVE|SESION|key=|session=/i);
    }
    expect(describeGoogleFailure(`something odd at ${url}`)).toBe('error desconocido');
  });
});

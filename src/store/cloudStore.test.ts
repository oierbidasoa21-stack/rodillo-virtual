import { describe, expect, it } from 'vitest';
import { cloudError } from './cloudStore';

describe('Supabase errors in words', () => {
  it('explains no connection or a paused project, and never says data is lost', () => {
    const msg = cloudError(new TypeError('Failed to fetch'));
    expect(msg).toContain('en pausa');
    expect(msg).toContain('Tus datos siguen en este navegador');
  });

  it('turns the link throttle into a wait', () => {
    expect(
      cloudError(new Error('For security purposes, you can only request this after 42 seconds.')),
    ).toBe('Acabas de pedir un enlace: espera 42 segundos antes de pedir otro.');
    expect(
      cloudError(new Error('For security purposes, you can only request this after 0 seconds.')),
    ).toContain('unos segundos');
  });

  it('says when sign-ups are closed', () => {
    expect(cloudError(new Error('Signups not allowed for otp'))).toContain(
      'registro de cuentas nuevas está cerrado',
    );
  });
});

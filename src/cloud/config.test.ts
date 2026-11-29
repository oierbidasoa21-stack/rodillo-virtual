import { describe, expect, it } from 'vitest';
import { cloudConfig, looksLikeServiceRole, withConnectOrigin } from './config';

const jwt = (payload: object) => `x.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.y`;

describe('Supabase configuration', () => {
  it('needs both variables, an https URL (or local http) and a public key', () => {
    const ok = cloudConfig({
      VITE_SUPABASE_URL: 'https://abcd.supabase.co/',
      VITE_SUPABASE_ANON_KEY: jwt({ role: 'anon' }),
    });
    expect(ok).toMatchObject({
      url: 'https://abcd.supabase.co',
      origin: 'https://abcd.supabase.co',
    });
    expect(cloudConfig({})).toBeNull();
    expect(cloudConfig({ VITE_SUPABASE_URL: 'https://abcd.supabase.co' })).toBeNull();
    expect(
      cloudConfig({ VITE_SUPABASE_URL: 'http://abcd.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toBeNull();
    expect(
      cloudConfig({ VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toMatchObject({ origin: 'http://127.0.0.1:54321' });
    expect(
      cloudConfig({ VITE_SUPABASE_URL: 'no es una url', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toBeNull();
  });

  it('refuses a service_role key: it must never ship in the web app', () => {
    expect(looksLikeServiceRole(jwt({ role: 'service_role' }))).toBe(true);
    expect(looksLikeServiceRole('sb_secret_abc')).toBe(true);
    expect(looksLikeServiceRole(jwt({ role: 'anon' }))).toBe(false);
    expect(looksLikeServiceRole('sb_publishable_abc')).toBe(false);
    expect(
      cloudConfig({
        VITE_SUPABASE_URL: 'https://abcd.supabase.co',
        VITE_SUPABASE_ANON_KEY: jwt({ role: 'service_role' }),
      }),
    ).toBeNull();
  });

  it('adds the project origin to connect-src only, once, and nothing without it', () => {
    const policy = "default-src 'self'; connect-src 'self' https://a.test; img-src 'self'";
    const out = withConnectOrigin(policy, 'https://abcd.supabase.co');
    expect(out).toBe(
      "default-src 'self'; connect-src 'self' https://a.test https://abcd.supabase.co; img-src 'self'",
    );
    expect(withConnectOrigin(out, 'https://abcd.supabase.co')).toBe(out);
    expect(withConnectOrigin(policy, null)).toBe(policy);
  });
});

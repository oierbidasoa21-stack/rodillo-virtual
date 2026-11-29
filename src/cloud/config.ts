/**
 * Supabase settings (Datos en Supabase, #63). The project URL and the public
 * (anon / publishable) key come in at build time as VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY; both are public on purpose: Row Level Security
 * protects the data. Without them the account part of the app does not exist
 * and nothing talks to Supabase. Never the service_role key.
 */
export interface CloudConfig {
  url: string;
  anonKey: string;
  /** The URL's origin, the one the CSP must allow. */
  origin: string;
}

/** Local Supabase (the CLI) runs on plain http at localhost; anything else must be https. */
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

export function cloudConfig(env: {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}): CloudConfig | null {
  const raw = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!raw || !anonKey) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const ok =
    url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname));
  if (!ok || url.username || url.password) return null;
  // A service_role key must never ship in a web app: refuse to start with one.
  if (looksLikeServiceRole(anonKey)) return null;
  return { url: url.origin, anonKey, origin: url.origin };
}

/** Legacy keys are JWTs with a `role` claim; the new secret keys start with `sb_secret_`. */
export function looksLikeServiceRole(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const payload = key.split('.')[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(atobUrl(payload)) as { role?: unknown };
    return json.role === 'service_role';
  } catch {
    return false;
  }
}

/** Base64url to text (atob exists in browsers and in Node). */
const atobUrl = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

/** The policy with `origin` added to connect-src (once). */
export function withConnectOrigin(policy: string, origin: string | null): string {
  if (!origin) return policy;
  return policy
    .split(';')
    .map((d) => {
      const parts = d.trim().split(/\s+/);
      if (parts[0] !== 'connect-src' || parts.includes(origin)) return d.trim();
      return [...parts, origin].join(' ');
    })
    .join('; ');
}

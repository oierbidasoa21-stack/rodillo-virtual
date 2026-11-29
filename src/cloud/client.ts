import type { SupabaseClient } from '@supabase/supabase-js';
import { cloudConfig } from './config';

/** The Supabase project this build talks to, or null (local-only app). */
export const CLOUD = cloudConfig(import.meta.env);

let client: Promise<SupabaseClient> | null = null;

/**
 * The Supabase client, loaded on first use (its library is a chunk of its
 * own, which builds without a project neither load nor precache). Null without a project.
 * The session (not the user's data) is kept by supabase-js in localStorage.
 */
export function getClient(): Promise<SupabaseClient> | null {
  if (!CLOUD) return null;
  const { url, anonKey } = CLOUD;
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, anonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
  );
  return client;
}

/** Where the magic link brings the user back: this app, wherever it is served. */
export const redirectUrl = () => new URL(import.meta.env.BASE_URL, location.origin).href;

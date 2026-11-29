import { create } from 'zustand';
import { CLOUD, getClient, redirectUrl } from '../cloud/client';

export type CloudStatus = 'off' | 'loading' | 'signedOut' | 'linkSent' | 'signedIn';

interface CloudStore {
  /** 'off': this build has no Supabase project, the app is local-only. */
  status: CloudStatus;
  email: string | null;
  error: string | null;
  init: () => Promise<void>;
  sendLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Why a call to Supabase failed, in words. A network error is the usual sign
 * of no connection or of a free project paused after a week unused.
 */
export function cloudError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/fetch|network|load failed/i.test(msg)) {
    return 'No se ha podido contactar con Supabase: sin conexión, o el proyecto está en pausa (en el plan gratuito se pausa tras una semana sin uso; reactívalo en supabase.com). Tus datos siguen en este navegador.';
  }
  if (/rate limit|too many/i.test(msg)) {
    return 'Supabase limita los correos seguidos: espera unos minutos y vuelve a probar.';
  }
  if (/signups not allowed|not allowed/i.test(msg)) {
    return 'Ese correo no tiene cuenta en este proyecto (el registro de cuentas nuevas está cerrado).';
  }
  return `Supabase dice: ${msg}`;
}

/** Account of the optional Supabase project (Datos en Supabase, #63). */
export const useCloudStore = create<CloudStore>()((set) => ({
  status: CLOUD ? 'loading' : 'off',
  email: null,
  error: null,
  init: async () => {
    const pending = getClient();
    if (!pending) return;
    try {
      const client = await pending;
      // Coming back from the magic link, supabase-js exchanges the code itself.
      const { data } = await client.auth.getSession();
      set({
        status: data.session ? 'signedIn' : 'signedOut',
        email: data.session?.user.email ?? null,
      });
      client.auth.onAuthStateChange((_event, session) => {
        set({
          status: session ? 'signedIn' : 'signedOut',
          email: session?.user.email ?? null,
          error: null,
        });
      });
    } catch (e) {
      set({ status: 'signedOut', error: cloudError(e) });
    }
  },
  sendLink: async (email) => {
    const pending = getClient();
    if (!pending) return;
    set({ error: null });
    try {
      const client = await pending;
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectUrl() },
      });
      if (error) throw error;
      set({ status: 'linkSent', email });
    } catch (e) {
      set({ error: cloudError(e) });
    }
  },
  signOut: async () => {
    const pending = getClient();
    if (!pending) return;
    try {
      await (await pending).auth.signOut();
    } catch (e) {
      set({ error: cloudError(e) });
    }
    // Local data stays: signing out only forgets the session.
    set({ status: 'signedOut', email: null });
  },
}));

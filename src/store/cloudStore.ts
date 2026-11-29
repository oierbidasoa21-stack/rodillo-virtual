import { create } from 'zustand';
import { CLOUD, getClient, redirectUrl } from '../cloud/client';
import { supabaseBackend } from '../cloud/supabaseBackend';
import { runSync } from '../cloud/sync';
import { setLocalChangeListener, storage } from '../storage/repositories';
import { loadAll } from './loadAll';

export type CloudStatus = 'off' | 'loading' | 'signedOut' | 'linkSent' | 'signedIn';

interface CloudStore {
  /** 'off': this build has no Supabase project, the app is local-only. */
  status: CloudStatus;
  email: string | null;
  error: string | null;
  /** Sync (signed in only). */
  syncing: boolean;
  lastSyncMs: number | null;
  /** Local changes not uploaded yet. */
  pending: number;
  syncError: string | null;
  init: () => Promise<void>;
  sendLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** One sync round now (no-op if one is running: it is repeated after). */
  syncNow: () => Promise<void>;
}

/** With the app open: a round every 5 minutes, and 5 s after a local change. */
const EVERY_MS = 5 * 60_000;
const AFTER_CHANGE_MS = 5_000;

/**
 * Why a call to Supabase failed, in words. A network error is the usual sign
 * of no connection or of a free project paused after a week unused.
 */
export function cloudError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/fetch|network|load failed/i.test(msg)) {
    return 'No se ha podido contactar con Supabase: sin conexión, o el proyecto está en pausa (en el plan gratuito se pausa tras una semana sin uso; reactívalo en supabase.com). Tus datos siguen en este navegador.';
  }
  if (/for security purposes|only request this after/i.test(msg)) {
    const sec = /after (\d+) seconds?/i.exec(msg)?.[1];
    return `Acabas de pedir un enlace: espera ${sec && sec !== '0' ? `${sec} segundos` : 'unos segundos'} antes de pedir otro.`;
  }
  if (/rate limit|too many/i.test(msg)) {
    return 'Supabase limita los correos seguidos: espera unos minutos y vuelve a probar.';
  }
  if (/signups not allowed|not allowed/i.test(msg)) {
    return 'Ese correo no tiene cuenta en este proyecto (el registro de cuentas nuevas está cerrado).';
  }
  return `Supabase dice: ${msg}`;
}

let timer: ReturnType<typeof setInterval> | null = null;
let soon: ReturnType<typeof setTimeout> | null = null;
let again = false;

/** Account and sync of the optional Supabase project (Datos en Supabase, #63). */
export const useCloudStore = create<CloudStore>()((set, get) => {
  const refreshPending = async () => set({ pending: (await storage.listOutbox()).length });
  const onOnline = () => void get().syncNow();
  const start = () => {
    if (timer) return;
    timer = setInterval(() => void get().syncNow(), EVERY_MS);
    window.addEventListener('online', onOnline);
    setLocalChangeListener(() => {
      void refreshPending();
      if (soon) clearTimeout(soon);
      soon = setTimeout(() => void get().syncNow(), AFTER_CHANGE_MS);
    });
    void storage.getSyncMeta().then((m) => set({ lastSyncMs: m.lastSyncMs }));
    void get().syncNow();
  };
  const stop = () => {
    if (timer) clearInterval(timer);
    if (soon) clearTimeout(soon);
    timer = soon = null;
    window.removeEventListener('online', onOnline);
    setLocalChangeListener(null);
  };
  const signedIn = (email: string | null) => {
    set({ status: 'signedIn', email, error: null });
    start();
  };
  const signedOut = () => {
    stop();
    set({ status: 'signedOut', email: null, syncing: false });
  };

  return {
    status: CLOUD ? 'loading' : 'off',
    email: null,
    error: null,
    syncing: false,
    lastSyncMs: null,
    pending: 0,
    syncError: null,
    init: async () => {
      const pending = getClient();
      if (!pending) return;
      try {
        const client = await pending;
        // Coming back from the magic link, supabase-js exchanges the code itself.
        const { data } = await client.auth.getSession();
        if (data.session) signedIn(data.session.user.email ?? null);
        else signedOut();
        client.auth.onAuthStateChange((_event, session) => {
          if (session) {
            if (get().status !== 'signedIn') signedIn(session.user.email ?? null);
          } else if (get().status === 'signedIn') signedOut();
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
      signedOut();
    },
    syncNow: async () => {
      const pending = getClient();
      if (!pending || get().status !== 'signedIn') return;
      if (get().syncing) {
        again = true;
        return;
      }
      set({ syncing: true });
      try {
        const client = await pending;
        // The session is local (no request): offline, the error comes from the sync itself.
        const { data } = await client.auth.getSession();
        const user = data.session?.user;
        if (!user) return;
        const result = await runSync(storage, supabaseBackend(client, user.id), user.id);
        // Rows from the other computer change what the screens show.
        if (result.applied > 0) await loadAll();
        set({ lastSyncMs: Date.now(), syncError: null });
      } catch (e) {
        set({ syncError: cloudError(e) });
      } finally {
        set({ syncing: false });
        await refreshPending();
        if (again) {
          again = false;
          void get().syncNow();
        }
      }
    },
  };
});

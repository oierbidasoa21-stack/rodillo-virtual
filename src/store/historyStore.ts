import { create } from 'zustand';
import type { SessionSummary } from '../domain/metrics/summary';
import { storage } from '../storage/repositories';

interface HistoryStore {
  /** Oldest first. */
  sessions: SessionSummary[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (session: SessionSummary) => Promise<void>;
  clear: () => Promise<void>;
  /** Deletes one session and its recording. */
  remove: (id: string) => Promise<void>;
  /** Sets (or, with null, clears) how hard a saved session felt. */
  setRpe: (id: string, rpe: number | null) => Promise<void>;
}

export const useHistoryStore = create<HistoryStore>()((set, get) => ({
  sessions: [],
  loaded: false,
  load: async () => {
    set({ sessions: await storage.listHistory(), loaded: true });
  },
  add: async (session) => {
    set({ sessions: [...get().sessions, session] });
    await storage.addHistory(session);
  },
  clear: async () => {
    set({ sessions: [] });
    await storage.clearHistory();
  },
  remove: async (id) => {
    set({ sessions: get().sessions.filter((s) => s.id !== id) });
    await storage.deleteSession(id);
  },
  setRpe: async (id, rpe) => {
    const current = get().sessions.find((s) => s.id === id);
    if (!current) return;
    const { rpe: _old, ...rest } = current;
    void _old;
    const next: SessionSummary = rpe === null ? rest : { ...rest, rpe };
    set({ sessions: get().sessions.map((s) => (s.id === id ? next : s)) });
    await storage.addHistory(next);
  },
}));

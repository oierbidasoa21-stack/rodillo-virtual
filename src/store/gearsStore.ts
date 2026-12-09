import { create } from 'zustand';
import { type Gear, buildGears, shiftGear, startGear } from '../domain/gears/gears';

interface GearsStore {
  gears: readonly Gear[];
  /** Index into `gears`, easiest first. */
  index: number;
  shift: (delta: number) => void;
  /** Back to the starting gear (a new session). */
  reset: () => void;
}

const GEARS = buildGears();

/** The current virtual gear (phase 8). Not persisted: every session starts in the middle. */
export const useGearsStore = create<GearsStore>()((set) => ({
  gears: GEARS,
  index: startGear(GEARS),
  shift: (delta) => set((s) => ({ index: shiftGear(s.index, delta, s.gears.length) })),
  reset: () => set({ index: startGear(GEARS) }),
}));

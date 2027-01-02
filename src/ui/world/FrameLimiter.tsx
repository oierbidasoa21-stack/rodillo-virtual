import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { type FrameLimitState, limitFrame } from '../../domain/world/frameBudget';

/**
 * Draws at most `fps` frames a second (T26, 3). The canvas runs with `frameloop="never"`
 * (set on the Canvas, so a re-render does not turn React Three Fiber's own loop back on)
 * and this loop asks for a frame only when its turn comes. A laptop that cannot hold 60 gets a
 * steady 30 instead of jumping between the two, and one that can spends less battery.
 */
export default function FrameLimiter({ fps }: { fps: number }) {
  const advance = useThree((s) => s.advance);
  const clock = useThree((s) => s.clock);
  useEffect(() => {
    const limit: FrameLimitState = { nextMs: null };
    let id = 0;
    // React Three Fiber takes the time in seconds, on its clock: carry on from where it is.
    const base = clock.elapsedTime;
    let t0: number | null = null;
    const step = (t: number) => {
      id = requestAnimationFrame(step);
      if (!limitFrame(limit, t, fps)) return;
      t0 ??= t;
      advance(base + (t - t0) / 1000);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [fps, advance, clock]);
  return null;
}

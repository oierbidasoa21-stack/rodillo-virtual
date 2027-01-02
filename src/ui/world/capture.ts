/**
 * Fixed views of the rider for the screenshots of T28 (side, three-quarter, close, face) and
 * a fixed crank angle for the pedalling sequence. Only in a build made with
 * `vite build --mode capture`: in the normal build `captureView()` is always null and the
 * bundler drops the rest. The screenshot script sets `window.__rvCapture`.
 */
export interface CaptureView {
  camera?: 'side' | 'threeQuarter' | 'backClose' | 'face' | 'legs' | 'hands';
  /** Crank angle (0 = left pedal at the top); the legs stop there. */
  crankRad?: number;
  /** Time for the rider's small movements, so every shot has the head in the same place. */
  timeSec?: number;
}

/** Where the camera stands and looks, in the bike's model space (x right, y up, -z ahead). */
export const CAPTURE_CAMERAS: Record<
  NonNullable<CaptureView['camera']>,
  { at: [number, number, number]; look: [number, number, number]; fov: number }
> = {
  side: { at: [3.4, 1.0, -0.05], look: [0, 0.78, -0.05], fov: 40 },
  threeQuarter: { at: [2.4, 1.5, -2.7], look: [0, 0.85, -0.1], fov: 40 },
  backClose: { at: [0.75, 1.65, 2.5], look: [0, 1.0, 0.05], fov: 40 },
  face: { at: [1.15, 1.55, -1.7], look: [0, 1.3, -0.25], fov: 30 },
  hands: { at: [0.9, 1.35, -1.0], look: [0.1, 1.0, -0.5], fov: 30 },
  legs: { at: [2.6, 0.85, -0.05], look: [0, 0.68, 0.02], fov: 36 },
};

export function captureView(): CaptureView | null {
  if (import.meta.env.MODE !== 'capture') return null;
  return (window as { __rvCapture?: CaptureView }).__rvCapture ?? null;
}

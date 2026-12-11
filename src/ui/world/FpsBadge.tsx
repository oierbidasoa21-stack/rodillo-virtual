import { type RefObject, useEffect, useState } from 'react';
import { GRAPHICS_QUALITY_LABEL, type GraphicsQuality } from '../../domain/world/quality';

interface Props {
  /** World3D calls it about once a second with the frames per second. */
  sinkRef: RefObject<((fps: number) => void) | null>;
  /** What the automatic quality is drawing, when it has changed it (null otherwise). */
  auto: { quality: GraphicsQuality; dpr: number } | null;
}

/**
 * Frames per second in a corner of the 3D view (T24, Ajustes → Mostrar fps). Small and
 * out of the way of the HUD; it re-renders on its own, not the whole view.
 */
export default function FpsBadge({ sinkRef, auto }: Props) {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    sinkRef.current = (v) => setFps(Math.round(v));
    return () => {
      sinkRef.current = null;
    };
  }, [sinkRef]);
  return (
    <p className="fps-badge num" aria-live="off">
      <b>{fps ?? '—'}</b> fps
      {auto && (
        <span className="fps-auto">
          Auto: {GRAPHICS_QUALITY_LABEL[auto.quality]} · {Math.round(auto.dpr * 100)} %
        </span>
      )}
    </p>
  );
}

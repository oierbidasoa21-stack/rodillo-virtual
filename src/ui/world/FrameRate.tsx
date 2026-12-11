import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { fpsOf } from '../../domain/world/autoQuality';

interface Props {
  /** Called about once a second with the frames per second of that second. */
  onSecond: (fps: number) => void;
}

/**
 * Measures the frame rate inside the canvas (T24). Frames longer than half a second
 * (a hidden tab, the canvas being created) are left out, so they do not read as a
 * slow laptop.
 */
export default function FrameRate({ onSecond }: Props) {
  const frames = useRef<number[]>([]);
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    frames.current.push(delta);
    if (delta <= 0.5) elapsed.current += delta;
    if (elapsed.current < 1) return;
    const fps = fpsOf(frames.current);
    frames.current = [];
    elapsed.current = 0;
    if (fps !== null) onSecond(fps);
  });
  return null;
}

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { beginFrame, endFrame } from './frameClock';

// Before every other useFrame callback (they run by ascending priority).
const FIRST = -10_000;

/** Marks each frame's start and the end of its render, for `frameClock` (T26, 2). */
export default function FrameClock() {
  const gl = useThree((s) => s.gl);
  useFrame(() => beginFrame(performance.now()), FIRST);
  useEffect(() => {
    const render = gl.render;
    gl.render = function (this: typeof gl, ...args: Parameters<typeof render>) {
      render.apply(this, args);
      endFrame(performance.now());
    };
    return () => {
      gl.render = render;
    };
  }, [gl]);
  return null;
}

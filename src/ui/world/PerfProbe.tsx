import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useRef } from 'react';
import type { FrameSample } from '../../domain/world/perfReport';

/** What the canvas tells «Medir rendimiento» (T26). */
export interface PerfProbeHandle {
  /** Starts recording again from the next frame. */
  start: () => void;
  /** Stops and hands back the frames recorded since start. */
  stop: () => FrameSample[];
  gpu: { renderer: string; vendor: string; webgl2: boolean; maxTextureSize: number };
  /** What the renderer holds on the graphics card right now. */
  memory: () => { geometries: number; textures: number; programs: number };
  /** Size of the drawing buffer and the pixel ratio it is drawn at. */
  canvas: () => { width: number; height: number; dpr: number };
}

interface Props {
  handleRef: RefObject<PerfProbeHandle | null>;
}

// First of the frame: React Three Fiber runs useFrame callbacks by ascending priority,
// and only a positive one takes the rendering over.
const FIRST = -1000;

/**
 * Measures each frame inside the canvas, for «Medir rendimiento» (T26): the time since
 * the previous frame, the main-thread time from the first useFrame callback to the end
 * of the render call, and the draw calls and triangles of that render (shadow map
 * passes included). It wraps the renderer's render call, and undoes it on unmount.
 */
export default function PerfProbe({ handleRef }: Props) {
  const gl = useThree((s) => s.gl);
  /** When the current frame started; read by the wrapped render call. */
  const frameStart = useRef<number | null>(null);
  useFrame(() => {
    frameStart.current = performance.now();
  }, FIRST);

  useEffect(() => {
    const ctx = gl.getContext();
    const info = ctx.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
      ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) ?? '',
    );
    const vendor = String(ctx.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : ctx.VENDOR) ?? '');
    const samples: FrameSample[] = [];
    let recording = false;
    let lastStart: number | null = null;
    const render = gl.render;
    gl.render = function (this: typeof gl, ...args: Parameters<typeof render>) {
      render.apply(this, args);
      if (!recording) return;
      const end = performance.now();
      const start = frameStart.current ?? end;
      if (lastStart !== null) {
        samples.push({
          intervalMs: start - lastStart,
          cpuMs: end - start,
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
        });
      }
      lastStart = start;
    };
    handleRef.current = {
      start: () => {
        samples.length = 0;
        lastStart = null;
        recording = true;
      },
      stop: () => {
        recording = false;
        return samples.slice();
      },
      gpu: {
        renderer,
        vendor,
        webgl2:
          typeof WebGL2RenderingContext !== 'undefined' && ctx instanceof WebGL2RenderingContext,
        maxTextureSize: Number(ctx.getParameter(ctx.MAX_TEXTURE_SIZE)) || 0,
      },
      memory: () => ({
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
      }),
      canvas: () => ({
        width: gl.domElement.width,
        height: gl.domElement.height,
        dpr: gl.getPixelRatio(),
      }),
    };
    return () => {
      gl.render = render;
      handleRef.current = null;
    };
  }, [gl, handleRef]);
  return null;
}

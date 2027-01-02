import { useFrame, useThree } from '@react-three/fiber';
import { frameJobsMs, pendingJobs } from './frameClock';
import { type RefObject, useEffect, useRef } from 'react';
import {
  FloatType,
  type Light,
  LinearMipmapLinearFilter,
  LinearMipmapNearestFilter,
  type Material,
  type Mesh,
  NearestMipmapLinearFilter,
  NearestMipmapNearestFilter,
  type Texture,
} from 'three';
import { type FrameSample, textureBytes } from '../../domain/world/perfReport';
import { resetLoadPeaks } from './perfLoad';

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
  /** Estimated bytes of the textures in the scene and the shadow maps (see textureBytes). */
  textureBytes: () => number;
  /**
   * Main-thread tasks of over 50 ms since start (T26, 2), where the browser reports them
   * (Chrome): the hitches between frames as well as the long frames. Null elsewhere.
   */
  longTasks: () => { count: number; longestMs: number } | null;
  /** Landscape work still waiting now (T26, 2). */
  pendingJobs: () => number;
}

const MIPMAP_FILTERS = new Set<number>([
  LinearMipmapLinearFilter,
  LinearMipmapNearestFilter,
  NearestMipmapLinearFilter,
  NearestMipmapNearestFilter,
]);

/** Width and height of what a texture holds, whatever kind of picture it is. */
function pictureSize(t: Texture): { w: number; h: number } | null {
  const img = t.image as { width?: number; height?: number } | null | undefined;
  if (!img || !img.width || !img.height) return null;
  return { w: img.width, h: img.height };
}

/** The textures a material uses: its maps, and those among a shader's uniforms. */
function texturesOf(m: Material, into: Set<Texture>): void {
  for (const v of Object.values(m)) if ((v as Texture | null)?.isTexture) into.add(v as Texture);
  const uniforms = (m as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (uniforms) {
    for (const u of Object.values(uniforms)) {
      if ((u?.value as Texture | null)?.isTexture) into.add(u.value as Texture);
    }
  }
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
  const scene = useThree((s) => s.scene);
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
    const longTasks: number[] = [];
    let observer: PerformanceObserver | null = null;
    let longTasksSupported = false;
    let recording = false;
    let lastStart: number | null = null;
    // A hidden tab stops the frames: that interval is not a stall (T26).
    let hiddenSinceLast = document.hidden;
    const onVisibility = () => {
      hiddenSinceLast = true;
    };
    document.addEventListener('visibilitychange', onVisibility);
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
          jobsMs: frameJobsMs(),
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          ...(hiddenSinceLast ? { hidden: true } : {}),
        });
      }
      hiddenSinceLast = document.hidden;
      lastStart = start;
    };
    handleRef.current = {
      start: () => {
        samples.length = 0;
        lastStart = null;
        recording = true;
        resetLoadPeaks();
        longTasks.length = 0;
        try {
          observer?.disconnect();
          observer = new PerformanceObserver((list) => {
            for (const e of list.getEntries()) longTasks.push(e.duration);
          });
          observer.observe({ type: 'longtask' });
          longTasksSupported = true;
        } catch {
          longTasksSupported = false;
        }
      },
      stop: () => {
        recording = false;
        observer?.disconnect();
        observer = null;
        return samples.slice();
      },
      longTasks: () =>
        longTasksSupported
          ? { count: longTasks.length, longestMs: longTasks.reduce((m, d) => Math.max(m, d), 0) }
          : null,
      pendingJobs: () => pendingJobs(),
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
      textureBytes: () => {
        const textures = new Set<Texture>();
        let shadows = 0;
        scene.traverse((o) => {
          const mats = (o as Mesh).material;
          if (mats) for (const m of Array.isArray(mats) ? mats : [mats]) texturesOf(m, textures);
          const light = o as unknown as Light & {
            shadow?: { map: unknown; mapSize: { x: number; y: number } };
          };
          const shadow = light.shadow;
          if (light.isLight && light.castShadow && shadow?.map) {
            // A depth and a colour texture of the map's size.
            shadows += 2 * textureBytes(shadow.mapSize.x, shadow.mapSize.y);
          }
        });
        let bytes = shadows;
        for (const t of textures) {
          const size = pictureSize(t);
          if (!size) continue;
          bytes += textureBytes(size.w, size.h, {
            float: t.type === FloatType,
            mipmaps: t.generateMipmaps && MIPMAP_FILTERS.has(t.minFilter),
          });
        }
        return bytes;
      },
    };
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      gl.render = render;
      handleRef.current = null;
    };
  }, [gl, scene, handleRef]);
  return null;
}

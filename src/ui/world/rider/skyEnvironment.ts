import {
  BackSide,
  BufferAttribute,
  Color,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';

/** Sky, horizon and ground colours of the light of the day (see `sun.ts`). */
export interface SkyColours {
  sky: string;
  horizon: string;
  ground: string;
}

/**
 * A small environment map of the day's sky for the rider's materials (T28): the helmet,
 * glasses and the sheen of the lycra reflect the sky and the road instead of black. It is
 * a gradient sphere (no photo, no download), filtered once by the PMREM generator.
 */
export function skyEnvironment(gl: WebGLRenderer, colours: SkyColours): WebGLRenderTarget {
  const geo = new SphereGeometry(10, 32, 16);
  const pos = geo.getAttribute('position');
  const rgb = new Float32Array(pos.count * 3);
  const sky = new Color(colours.sky);
  const horizon = new Color(colours.horizon);
  const ground = new Color(colours.ground);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    if (y >= 0) c.copy(horizon).lerp(sky, Math.sqrt(y));
    else c.copy(horizon).lerp(ground, Math.min(1, Math.sqrt(-y) * 1.6));
    rgb.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(rgb, 3));
  const scene = new Scene();
  const material = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  scene.add(new Mesh(geo, material));
  const pmrem = new PMREMGenerator(gl);
  const target = pmrem.fromScene(scene, 0.04);
  pmrem.dispose();
  geo.dispose();
  material.dispose();
  // The whole render target: whoever uses its texture frees the target when done.
  return target;
}

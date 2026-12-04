import { type Material, Vector4 } from 'three';
import type { BlockRect } from '../../domain/world/fineGround';

/** Most fine ground blocks drawn at once (phase 12, 3c): more than 900 m round the rider needs. */
export const MAX_FINE_RECTS = 64;

/**
 * Rectangles where the fine ground is drawn: the near terrain and the orthophoto laid on
 * it are not drawn there (their fragments are discarded), so the two never fight. One
 * object shared by every material that uses it: changing it reaches all of them.
 */
export interface FineMask {
  rects: { value: Vector4[] };
  count: { value: number };
}

export function createFineMask(): FineMask {
  return {
    rects: { value: Array.from({ length: MAX_FINE_RECTS }, () => new Vector4()) },
    count: { value: 0 },
  };
}

/** Sets the rectangles (min x, max x, min z, max z), at most `MAX_FINE_RECTS`. */
export function setFineMask(mask: FineMask, rects: readonly BlockRect[]): void {
  const n = Math.min(rects.length, MAX_FINE_RECTS);
  for (let i = 0; i < n; i++) {
    const r = rects[i];
    if (r) mask.rects.value[i]?.set(r.minX, r.maxX, r.minZ, r.maxZ);
  }
  mask.count.value = n;
}

/**
 * Makes a material skip the fragments inside the mask's rectangles, by their world x
 * and z. Works with the standard materials (it hooks into their shader's own chunks).
 */
export function maskMaterial<M extends Material>(material: M, mask: FineMask): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFineRects = mask.rects;
    shader.uniforms.uFineCount = mask.count;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFineXZ;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFineXZ = (modelMatrix * vec4(transformed, 1.0)).xz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vFineXZ;
uniform vec4 uFineRects[${MAX_FINE_RECTS}];
uniform int uFineCount;`,
      )
      .replace(
        'void main() {',
        `void main() {
  for (int i = 0; i < ${MAX_FINE_RECTS}; i++) {
    if (i >= uFineCount) break;
    vec4 r = uFineRects[i];
    if (vFineXZ.x > r.x && vFineXZ.x < r.y && vFineXZ.y > r.z && vFineXZ.y < r.w) discard;
  }`,
      );
  };
  material.customProgramCacheKey = () => 'fine-mask';
  return material;
}

import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import type { FacadePattern } from '../../domain/world/buildingStyle';

/**
 * Façade textures drawn in the app (phase 12, step 5): one window bay by one floor,
 * repeated along each wall. In shades of grey, so the building's own colour (its vertex
 * colour, by use) tints them. Drawn, not downloaded: nothing of anybody's is used.
 */
export function facadeTexture(pattern: FacadePattern, px: number, anisotropy: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, pattern, px);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = anisotropy;
  return t;
}

/** A light, fixed grain (the same every time), so plain walls are not flat. */
function grain(ctx: CanvasRenderingContext2D, px: number, from: number, to: number) {
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cell = Math.max(1, Math.round(px / 64));
  for (let y = 0; y < px; y += cell) {
    for (let x = 0; x < px; x += cell) {
      const g = Math.round(255 * (from + (to - from) * rnd()));
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

const grey = (v: number) => {
  const g = Math.round(255 * v);
  return `rgb(${g},${g},${g})`;
};

function draw(ctx: CanvasRenderingContext2D, pattern: FacadePattern, px: number) {
  const s = (f: number) => Math.round(f * px);
  if (pattern === 'windows') {
    // Plaster, a window in the middle of the bay, its frame and sill, and a thin line
    // between floors. The canvas's top is the top of the floor.
    grain(ctx, px, 0.92, 1);
    ctx.fillStyle = grey(0.86);
    ctx.fillRect(0, 0, px, s(0.04));
    ctx.fillStyle = grey(0.96);
    ctx.fillRect(s(0.26), s(0.22), s(0.48), s(0.5));
    ctx.fillStyle = 'rgb(58,66,76)';
    ctx.fillRect(s(0.3), s(0.26), s(0.4), s(0.42));
    // Reflection: the upper part of the glass a little lighter.
    ctx.fillStyle = 'rgb(92,104,118)';
    ctx.fillRect(s(0.3), s(0.26), s(0.4), s(0.12));
    // Mullion and sill.
    ctx.fillStyle = grey(0.9);
    ctx.fillRect(s(0.49), s(0.26), Math.max(1, s(0.02)), s(0.42));
    ctx.fillStyle = grey(0.8);
    ctx.fillRect(s(0.24), s(0.72), s(0.52), Math.max(1, s(0.04)));
    return;
  }
  if (pattern === 'panels') {
    // Corrugated metal: vertical ribs, a darker band at the top.
    const ribs = 8;
    for (let i = 0; i < ribs; i++) {
      const x = (i * px) / ribs;
      ctx.fillStyle = grey(0.95);
      ctx.fillRect(x, 0, px / ribs / 2, px);
      ctx.fillStyle = grey(0.82);
      ctx.fillRect(x + px / ribs / 2, 0, px / ribs / 2, px);
    }
    ctx.fillStyle = grey(0.7);
    ctx.fillRect(0, 0, px, s(0.06));
    return;
  }
  // Plain: stone or plaster.
  grain(ctx, px, 0.84, 1);
}

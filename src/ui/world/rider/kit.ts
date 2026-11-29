import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/**
 * The rider's kit, drawn on canvases: our own colours and shapes, no brands or
 * logos. Textures follow the body parts' coordinates (see `body.ts`): u goes round
 * the part, v along it from the joint nearest the body.
 */
export const KIT = {
  jersey: '#1f5fd1',
  jerseyDark: '#173f8c',
  stripe: '#f4f6f8',
  shorts: '#1d2430',
  skin: '#e0b48f',
  shoe: '#f2f2f2',
  glove: '#24272c',
  helmet: '#f4f4f4',
  helmetVent: '#30343a',
  glasses: '#1c2733',
} as const;

function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  return t;
}

/**
 * Torso: shorts at the waist, then the jersey with darker side panels, a light band
 * across the chest and a collar. The canvas is drawn with v = 0 (pelvis) at the bottom.
 */
export function jerseyTexture(): CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    const y = (v: number) => 256 * (1 - v);
    ctx.fillStyle = KIT.jersey;
    ctx.fillRect(0, 0, 256, 256);
    // Side panels: round the torso u = 0.25 and 0.75 are the sides.
    ctx.fillStyle = KIT.jerseyDark;
    for (const u of [0.25, 0.75]) ctx.fillRect(256 * (u - 0.07), 0, 256 * 0.14, 256);
    // Chest band.
    ctx.fillStyle = KIT.stripe;
    ctx.fillRect(0, y(0.66), 256, 256 * 0.07);
    ctx.fillStyle = KIT.jerseyDark;
    ctx.fillRect(0, y(0.59), 256, 256 * 0.025);
    // Collar.
    ctx.fillStyle = KIT.jerseyDark;
    ctx.fillRect(0, y(1), 256, 256 * 0.05);
    // Bib shorts at the waist.
    ctx.fillStyle = KIT.shorts;
    ctx.fillRect(0, y(0.14), 256, 256 * 0.14);
  });
}

/** Upper arm: the sleeve with a light cuff, then bare arm to the elbow. */
export function sleeveTexture(): CanvasTexture {
  return canvasTexture(16, 128, (ctx) => {
    const y = (v: number) => 128 * (1 - v);
    ctx.fillStyle = KIT.skin;
    ctx.fillRect(0, 0, 16, 128);
    ctx.fillStyle = KIT.jersey;
    ctx.fillRect(0, y(0.55), 16, 128 * 0.55);
    ctx.fillStyle = KIT.stripe;
    ctx.fillRect(0, y(0.55), 16, 128 * 0.06);
  });
}

/** Thigh: bib shorts most of the way, a light gripper band, bare just above the knee. */
export function shortsTexture(): CanvasTexture {
  return canvasTexture(16, 128, (ctx) => {
    const y = (v: number) => 128 * (1 - v);
    ctx.fillStyle = KIT.skin;
    ctx.fillRect(0, 0, 16, 128);
    ctx.fillStyle = KIT.shorts;
    ctx.fillRect(0, y(0.8), 16, 128 * 0.8);
    ctx.fillStyle = KIT.jerseyDark;
    ctx.fillRect(0, y(0.8), 16, 128 * 0.05);
  });
}

/** Shin: bare leg and a white sock at the ankle. */
export function sockTexture(): CanvasTexture {
  return canvasTexture(16, 128, (ctx) => {
    const y = (v: number) => 128 * (1 - v);
    ctx.fillStyle = KIT.skin;
    ctx.fillRect(0, 0, 16, 128);
    ctx.fillStyle = KIT.shoe;
    ctx.fillRect(0, y(1), 16, 128 * 0.2);
  });
}

/** Helmet: white shell with dark vents running front to back. */
export function helmetTexture(): CanvasTexture {
  return canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = KIT.helmet;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = KIT.helmetVent;
    // Vents round the top: short dark slots on the upper half of the shell.
    for (let k = 0; k < 10; k++) {
      ctx.fillRect(k * 25.6 + 6, 18, 9, 46);
    }
    // A dark band round the rim.
    ctx.fillRect(0, 112, 256, 16);
  });
}

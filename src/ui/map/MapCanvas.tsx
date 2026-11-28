import { useEffect, useRef, useState } from 'react';
import {
  type MapView,
  fromScreen,
  panBy,
  toScreen,
  visibleTiles,
  zoomAt,
} from '../../domain/geo/mapView';
import type { LonLat } from '../../domain/route/routing';
import { createMapTileLoader } from '../../tiles/mapTiles';
import { MAP_ATTRIBUTION } from '../../tiles/sources';

interface Props {
  /** Where the map opens. */
  initial: MapView;
  /** Points picked so far, in order: start first, end last. */
  points: readonly LonLat[];
  /** The road between them, once calculated. */
  line: readonly LonLat[] | null;
  onAdd: (p: LonLat) => void;
  onMove: (index: number, p: LonLat) => void;
}

const MARKER_R = 11;
/** A press that moves less than this is a click, not a drag. */
const CLICK_PX = 5;

/**
 * A small street map drawn on a canvas: drag to move, wheel or buttons to zoom,
 * click to add a point, drag a point to move it. Tiles come through fetch, so
 * the CSP's img-src stays closed and no map library is needed.
 */
export default function MapCanvas({ initial, points, line, onAdd, onMove }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<MapView>(initial);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const [tick, setTick] = useState(0);
  const loader = useRef<ReturnType<typeof createMapTileLoader> | null>(null);
  const drag = useRef<
    | { kind: 'pan'; x: number; y: number; moved: number; start: { x: number; y: number } }
    | { kind: 'point'; index: number }
    | null
  >(null);

  useEffect(() => {
    const l = createMapTileLoader(() => setTick((t) => t + 1));
    loader.current = l;
    return () => l.dispose();
  }, []);

  // Follow the container's size.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw.
  useEffect(() => {
    const c = canvas.current;
    const l = loader.current;
    if (!c || !l) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#e9e5dc';
    ctx.fillRect(0, 0, size.w, size.h);
    const tiles = visibleTiles(view, size.w, size.h);
    l.keepOnly(tiles);
    for (const t of tiles) {
      const bmp = l.get(t);
      if (bmp) ctx.drawImage(bmp, t.sx, t.sy, 256, 256);
    }
    const at = (p: LonLat) => toScreen(view, size.w, size.h, p.lon, p.lat);
    if (line && line.length > 1) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const [width, colour] of [
        [7, 'rgba(255,255,255,0.9)'],
        [4, '#1f5fd6'],
      ] as const) {
        ctx.beginPath();
        line.forEach((p, i) => {
          const s = at(p);
          if (i) ctx.lineTo(s.x, s.y);
          else ctx.moveTo(s.x, s.y);
        });
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.stroke();
      }
    } else if (points.length > 1) {
      // Straight dashed guide until the road is calculated.
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      points.forEach((p, i) => {
        const s = at(p);
        if (i) ctx.lineTo(s.x, s.y);
        else ctx.moveTo(s.x, s.y);
      });
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1f5fd6';
      ctx.stroke();
      ctx.setLineDash([]);
    }
    points.forEach((p, i) => {
      const s = at(p);
      const last = i === points.length - 1 && points.length > 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, MARKER_R, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#1d8a4a' : last ? '#c0392b' : '#1f5fd6';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 0 ? 'S' : last ? 'L' : String(i), s.x, s.y + 0.5);
    });
  }, [view, size, points, line, tick]);

  // Wheel zoom (a non-passive listener, to stop the page from scrolling).
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      setView((v) =>
        zoomAt(v, size.w, size.h, e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1 : -1),
      );
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [size]);

  const local = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const hit = (x: number, y: number) =>
    points.findIndex((p) => {
      const s = toScreen(view, size.w, size.h, p.lon, p.lat);
      return Math.hypot(s.x - x, s.y - y) <= MARKER_R + 3;
    });

  return (
    <div className="map-wrap" ref={wrap}>
      <canvas
        ref={canvas}
        className="map-canvas"
        style={{ width: size.w, height: size.h }}
        aria-label="Mapa: pulsa para añadir un punto, arrastra para moverte"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const { x, y } = local(e);
          const i = hit(x, y);
          drag.current =
            i >= 0 ? { kind: 'point', index: i } : { kind: 'pan', x, y, moved: 0, start: { x, y } };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const { x, y } = local(e);
          if (d.kind === 'point') {
            onMove(d.index, fromScreen(view, size.w, size.h, x, y));
            return;
          }
          d.moved = Math.max(d.moved, Math.hypot(x - d.start.x, y - d.start.y));
          setView((v) => panBy(v, x - d.x, y - d.y));
          d.x = x;
          d.y = y;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d?.kind === 'pan' && d.moved < CLICK_PX) {
            const { x, y } = local(e);
            onAdd(fromScreen(view, size.w, size.h, x, y));
          }
        }}
      />
      <div className="map-zoom">
        <button
          type="button"
          aria-label="Acercar"
          onClick={() => setView((v) => zoomAt(v, size.w, size.h, size.w / 2, size.h / 2, 1))}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Alejar"
          onClick={() => setView((v) => zoomAt(v, size.w, size.h, size.w / 2, size.h / 2, -1))}
        >
          −
        </button>
      </div>
      <p className="map-attribution">
        <a href={MAP_ATTRIBUTION.data.href} target="_blank" rel="noreferrer">
          {MAP_ATTRIBUTION.data.text}
        </a>
        {' · '}
        <a href={MAP_ATTRIBUTION.rendering.href} target="_blank" rel="noreferrer">
          {MAP_ATTRIBUTION.rendering.text}
        </a>
      </p>
    </div>
  );
}

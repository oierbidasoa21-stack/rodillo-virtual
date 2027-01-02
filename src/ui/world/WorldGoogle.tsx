import { describeGoogleFailure } from '../../domain/world/googleFailure';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import {
  CesiumIonAuthPlugin,
  GLTFExtensionsPlugin,
  ReorientationPlugin,
  TileCompressionPlugin,
  UnloadTilesPlugin,
} from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { GoogleAnchor } from '../../domain/world/googleFrame';
import { isGoogleRootRequest } from '../../domain/world/googleQuota';
import type { GraphicsQuality } from '../../domain/world/quality';
import { GOOGLE_ION_ASSET_ID } from '../../tiles/google';

/** What Cesium ion answers for the asset, as far as the credits go. */
interface IonAsset {
  attributions?: { html: string; collapsible?: boolean }[];
}

/** One credit line from the tiles: plain text, or the picture of a logo (data: URL). */
export type GoogleCredit =
  { kind: 'text'; text: string } | { kind: 'image'; src: string; alt: string };

interface Props {
  token: string;
  anchor: GoogleAnchor;
  quality: GraphicsQuality;
  /** Every load of Google's root tileset, even one that fails: it counts against the quota. */
  onRootRequest: () => void;
  /** The landscape cannot be shown (bad token, no connection, quota): fall back, no retries. */
  onFail: (reason: string) => void;
  /** About once a second: the credits the tiles in view ask for. */
  onCredits: (credits: GoogleCredit[]) => void;
}

/**
 * How much detail and memory, by quality level: the error target (in pixels; lower is
 * sharper and heavier) and the most the tiles may take in memory.
 */
const DETAIL: Record<GraphicsQuality, { errorTarget: number; maxBytes: number }> = {
  high: { errorTarget: 8, maxBytes: 400 * 1024 * 1024 },
  medium: { errorTarget: 14, maxBytes: 250 * 1024 * 1024 },
  low: { errorTarget: 24, maxBytes: 150 * 1024 * 1024 },
  verylow: { errorTarget: 32, maxBytes: 100 * 1024 * 1024 },
};

/** Credits from the tiles, kept safe: text, or a data: picture (the Cesium ion logo). */
function toCredits(raw: { type: string; value: unknown }[]): GoogleCredit[] {
  const out: GoogleCredit[] = [];
  for (const a of raw) {
    if (a.type === 'string' && typeof a.value === 'string') {
      out.push({ kind: 'text', text: a.value });
    } else if (a.type === 'html' && typeof a.value === 'string') {
      // Never inject the HTML: take its pictures (data: only) and its text.
      const doc = new DOMParser().parseFromString(a.value, 'text/html');
      for (const img of doc.querySelectorAll('img')) {
        const src = img.getAttribute('src') ?? '';
        if (src.startsWith('data:image/')) out.push({ kind: 'image', src, alt: img.alt || 'Logo' });
      }
      const text = doc.body.textContent?.trim();
      if (text) out.push({ kind: 'text', text });
    }
  }
  return out;
}

/**
 * Google's Photorealistic 3D Tiles through Cesium ion (T27, a trial). Nothing is read
 * from the tiles: they are only drawn, laid at the route's centre (see googleAnchor).
 * Nothing is stored either: the service worker does not cache them (see workboxOptions).
 */
export default function WorldGoogle({
  token,
  anchor,
  quality,
  onRootRequest,
  onFail,
  onCredits,
}: Props) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const callbacks = useRef({ onRootRequest, onFail, onCredits });
  useEffect(() => {
    callbacks.current = { onRootRequest, onFail, onCredits };
  }, [onRootRequest, onFail, onCredits]);

  const holder = useRef<Group>(null);
  /** Cesium ion's own credits, from its answer for the asset. */
  const ionCredits = useRef<GoogleCredit[]>([]);
  const tilesRef = useRef<TilesRenderer | null>(null);

  useEffect(() => {
    const t = new TilesRenderer();
    const draco = new DRACOLoader()
      .setDecoderPath(`${import.meta.env.BASE_URL}draco/`)
      .setDecoderConfig({ type: 'js' });
    const ion = new CesiumIonAuthPlugin({
      apiToken: token,
      assetId: String(GOOGLE_ION_ASSET_ID),
      // No automatic refresh: a failure falls back instead of asking again and again.
      autoRefreshToken: false,
    });
    // For Google's tiles the library drops ion's own credits (the Cesium ion logo), which
    // its terms want on screen: keep them. An internal method of 3d-tiles-renderer 0.5.5,
    // checked in the test with invented tiles.
    const withAsset = ion as unknown as { _initializeFromAsset: (json: IonAsset) => void };
    const initialize = withAsset._initializeFromAsset.bind(ion);
    withAsset._initializeFromAsset = (json) => {
      ionCredits.current = toCredits(
        (json.attributions ?? []).map((a) => ({ type: 'html', value: a.html })),
      );
      initialize(json);
    };
    t.registerPlugin(ion);
    t.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    t.registerPlugin(new TileCompressionPlugin());
    t.registerPlugin(new UnloadTilesPlugin());
    t.registerPlugin(
      new ReorientationPlugin({
        lat: anchor.latRad,
        lon: anchor.lonRad,
        height: anchor.heightM,
        recenter: true,
      }),
    );
    // Counts each fetch of Google's root tileset, failures included. In fetchData, not
    // preprocessURL, which the library also runs after the root has loaded (no request).
    // First of all plugins, and it hands the fetch on: null lets the next one do it.
    t.registerPlugin({
      name: 'RV_QUOTA_COUNTER',
      priority: -1000,
      fetchData: (url: string | URL) => {
        if (isGoogleRootRequest(String(url))) callbacks.current.onRootRequest();
        return null;
      },
    });
    // Only a failure of the whole landscape falls back; a single tile that fails is skipped.
    const onError = (e: { tile: unknown; error?: unknown }) => {
      if (e.tile === null) {
        const message = e.error instanceof Error ? e.error.message : String(e.error ?? '');
        // The library's message holds the whole URL (Cesium key, Google session): never shown.
        callbacks.current.onFail(describeGoogleFailure(message));
      }
    };
    t.addEventListener('load-error', onError as never);
    const group = holder.current;
    group?.add(t.group);
    tilesRef.current = t;
    return () => {
      tilesRef.current = null;
      group?.remove(t.group);
      t.removeEventListener('load-error', onError as never);
      t.dispose();
      draco.dispose();
    };
  }, [token, anchor]);

  const sinceCredits = useRef(1);
  useFrame((_, delta) => {
    const t = tilesRef.current;
    if (!t) return;
    // Every frame: Google's plugin sets its own detail level when it is registered.
    const { errorTarget, maxBytes } = DETAIL[quality];
    t.errorTarget = errorTarget;
    t.lruCache.maxBytesSize = maxBytes;
    t.lruCache.minBytesSize = maxBytes * 0.6;
    t.setCamera(camera);
    t.setResolutionFromRenderer(camera, gl);
    camera.updateMatrixWorld();
    t.update();
    sinceCredits.current += delta;
    if (sinceCredits.current >= 1) {
      sinceCredits.current = 0;
      callbacks.current.onCredits([
        ...ionCredits.current,
        ...toCredits(t.getAttributions() as { type: string; value: unknown }[]),
      ]);
    }
  });

  // The library's frame has +Z north and X west; ours has z south and x east: half a turn.
  return <group ref={holder} rotation-y={Math.PI} />;
}

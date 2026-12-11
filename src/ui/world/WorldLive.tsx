import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Material, Mesh, type PerspectiveCamera } from 'three';

interface Props {
  /** Sun shadows on or off. */
  shadows: boolean;
  /** Far plane of the camera, in metres. */
  farM: number;
}

/**
 * What a quality level changes that the canvas only reads when it is created (T24): the
 * shadows and the camera's far plane. Set here while it runs, so the automatic quality
 * changes level without a new canvas (which, with real landscape, left the sky empty
 * for seconds while everything loaded again).
 */
export default function WorldLive({ shadows, farM }: Props) {
  // The renderer, scene and camera are read inside the effects: they are three.js
  // objects meant to be changed, not React state.
  const get = useThree((s) => s.get);

  useEffect(() => {
    const { gl, scene } = get();
    if (gl.shadowMap.enabled === shadows) return;
    gl.shadowMap.enabled = shadows;
    // Materials compile with or without shadows: they must be rebuilt once.
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const m: unknown = o.material;
      for (const mat of Array.isArray(m) ? m : [m])
        if (mat instanceof Material) mat.needsUpdate = true;
    });
  }, [get, shadows]);

  useEffect(() => {
    const cam = get().camera as PerspectiveCamera;
    if (cam.far === farM) return;
    cam.far = farM;
    cam.updateProjectionMatrix();
  }, [get, farM]);

  return null;
}

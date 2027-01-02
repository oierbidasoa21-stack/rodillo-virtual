import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';

/**
 * Tells World3D when the graphics card takes the WebGL context away and when the
 * browser gives it back (T26, 5). three.js already calls `preventDefault` on the loss,
 * which is what lets the browser restore it.
 */
export default function ContextWatch({
  onLost,
  onRestored,
}: {
  onLost: () => void;
  onRestored: () => void;
}) {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [canvas, onLost, onRestored]);
  return null;
}

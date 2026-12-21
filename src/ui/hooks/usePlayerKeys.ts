import { useEffect, useRef } from 'react';
import { type KeyAction, keyAction } from '../player/keys';

/**
 * Listens for the player's and race view's shortcuts (T25) while mounted. Space is taken
 * from the page, so it does not also press whatever button has the focus (which would
 * pause and resume at once).
 */
export function usePlayerKeys(handlers: Partial<Record<KeyAction, () => void>>) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target.tagName : undefined;
      const action = keyAction({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        targetTag: target,
      });
      const run = action ? latest.current[action] : undefined;
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

import { useEffect } from 'react';
import { useGearsStore } from '../../store/gearsStore';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';

const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Virtual gears on screen (phase 8): the current gear and two big buttons, and the
 * keyboard (↑ or + harder, ↓ or − easier). Only with a smart trainer connected and
 * virtual gears on in Ajustes, and not in an ERG block (`hidden`), where the trainer
 * holds the block's power whatever the gear.
 */
export default function GearControl({ hidden = false }: { hidden?: boolean }) {
  const trainer = useSensorsStore((s) => s.trainer.status);
  const on = useSettingsStore((s) => s.settings.virtualGears);
  const { gears, index, shift } = useGearsStore();
  const shown = !hidden && on && (trainer === 'connected' || trainer === 'reconnecting');

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (TYPING.has(target.tagName) || target.isContentEditable)) return;
      const delta =
        e.key === 'ArrowUp' || e.key === '+' ? 1 : e.key === 'ArrowDown' || e.key === '-' ? -1 : 0;
      if (!delta) return;
      e.preventDefault();
      shift(delta);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, shift]);

  if (!shown) return null;
  const gear = gears[index];
  return (
    <div className="gears" role="group" aria-label="Cambios virtuales">
      <button
        type="button"
        className="btn gear-btn"
        aria-label="Bajar marcha (más suave)"
        disabled={index === 0}
        onClick={() => shift(-1)}
      >
        −
      </button>
      <div className="gear-now num" aria-live="polite">
        <span className="gear-n">
          Marcha {index + 1}/{gears.length}
        </span>
        {gear && (
          <span className="gear-r">
            {gear.chainring}×{gear.cog}
          </span>
        )}
      </div>
      <button
        type="button"
        className="btn gear-btn"
        aria-label="Subir marcha (más dura)"
        disabled={index === gears.length - 1}
        onClick={() => shift(1)}
      >
        +
      </button>
    </div>
  );
}

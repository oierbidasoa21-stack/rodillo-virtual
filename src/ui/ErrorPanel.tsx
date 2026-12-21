import type { ReactNode } from 'react';
import { describeError, errorDetail } from './errorText';

interface Props {
  error: unknown;
  /** Renders the failed part again; left out when only a reload can help. */
  onRetry?: () => void;
  /** An extra line for this place (for example, that the session is saved). */
  note?: ReactNode;
  /** More buttons for this place (for example, «Cerrar» or «Seguir en 2D»). */
  actions?: ReactNode;
  /** Full screen, over everything, like the player and the ride view. */
  overlay?: boolean;
}

/** The message a failed part of the app shows (T25): what happened and what to do. */
export default function ErrorPanel({ error, onRetry, note, actions, overlay = false }: Props) {
  const text = describeError(error, typeof navigator !== 'undefined' && !navigator.onLine);
  return (
    <div className={overlay ? 'error-panel error-overlay' : 'error-panel'} role="alert">
      <div className="error-card">
        <h2>{text.title}</h2>
        <p>{text.detail}</p>
        {note && <p>{note}</p>}
        <div className="actions">
          {text.canRetry && onRetry && (
            <button type="button" className="btn primary" onClick={onRetry}>
              Reintentar
            </button>
          )}
          <button
            type="button"
            className={(text.canRetry && onRetry) || actions ? 'btn' : 'btn primary'}
            onClick={() => window.location.reload()}
          >
            Recargar la app
          </button>
          {actions}
        </div>
        <details>
          <summary>Detalles</summary>
          <code>{errorDetail(error)}</code>
        </details>
      </div>
    </div>
  );
}

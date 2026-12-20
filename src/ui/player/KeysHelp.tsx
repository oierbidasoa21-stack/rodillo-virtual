import { KEY_HELP } from './keys';

/** The shortcuts, over the player or race view (T25): «?» opens it, Esc or the button closes. */
export default function KeysHelp({
  where,
  onClose,
}: {
  where: 'player' | 'ride';
  onClose: () => void;
}) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="keys-title">
      <div className="box keys-help">
        <h3 id="keys-title">Atajos de teclado</h3>
        <dl>
          {KEY_HELP.filter((h) => !h.where || h.where === where).map((h) => (
            <div key={h.what} className="keys-row">
              <dt>
                {h.keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dt>
              <dd>{h.what}</dd>
            </div>
          ))}
        </dl>
        <p className="note">
          «Terminar» no tiene tecla a propósito, para que no se acabe una sesión sin querer.
        </p>
        <button type="button" className="btn primary" onClick={onClose} autoFocus>
          Cerrar
        </button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { SOFTWARE_HELP } from '../../domain/world/perfReport';

interface Props {
  text: string;
  /** The 3D was drawn by software: say it first, with how to fix it. */
  software: boolean;
  onClose: () => void;
}

/** The result of «Medir rendimiento» (T26): the report to copy, over the 3D view. */
export default function PerfReport({ text, software, onClose }: Props) {
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopied('ok'),
      () => setCopied('failed'),
    );
  };
  return (
    <div className="perf-report" role="dialog" aria-modal="true" aria-labelledby="perf-title">
      <div className="perf-card">
        <h2 id="perf-title">Informe de rendimiento</h2>
        {software ? (
          <div className="msg error" role="alert">
            {SOFTWARE_HELP.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : (
          <p className="note">
            Cópialo y pégalo donde te lo pidan. No lleva datos tuyos: solo la gráfica, el navegador
            y las cifras de la prueba.
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn primary" onClick={copy}>
            Copiar informe
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cerrar
          </button>
          {copied === 'ok' && (
            <span className="note" role="status">
              Copiado.
            </span>
          )}
          {copied === 'failed' && (
            <span className="note" role="status">
              No se ha podido copiar: selecciona el texto y cópialo a mano.
            </span>
          )}
        </div>
        <pre className="perf-text">{text}</pre>
      </div>
    </div>
  );
}

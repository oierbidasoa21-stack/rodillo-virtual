import { useState } from 'react';
import { GOOGLE_MONTHLY_LOADS, quotaLevel } from '../../domain/world/googleQuota';
import {
  clearIonToken,
  getIonToken,
  googleLoadsThisMonth,
  setIonToken,
} from '../../storage/googleLocal';
import { useSettingsStore } from '../../store/settingsStore';

/**
 * Ajustes → Paisaje de Google (T27, a trial): the switch, the user's Cesium ion token
 * (only in this browser) and this browser's count of the month's loads.
 */
export default function GoogleSettings() {
  const enabled = useSettingsStore((s) => s.settings.googleTiles);
  const update = useSettingsStore((s) => s.update);
  const [hasToken, setHasToken] = useState(() => getIonToken() !== null);
  const [draft, setDraft] = useState('');
  const [loads] = useState(() => googleLoadsThisMonth());
  const level = quotaLevel(loads);

  return (
    <div className="card">
      <div className="field">
        <label htmlFor="google-tiles">Paisaje de Google</label>
        <input
          id="google-tiles"
          type="checkbox"
          checked={enabled}
          onChange={(e) => void update({ googleTiles: e.target.checked })}
        />
        <span className="note">
          En prueba. En la vista 3D, el paisaje de Google Earth (Photorealistic 3D Tiles, a través
          de tu cuenta de Cesium ion) en vez del de la app. Encima solo van la carretera de tu ruta,
          el ciclista y los datos. Sin token, sin conexión o sin cupo, se ve el de siempre.
        </span>
      </div>
      <div className="field">
        <label htmlFor="ion-token">Token de Cesium ion</label>
        <input
          id="ion-token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasToken ? 'Guardado' : 'Pégalo aquí'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="button"
          className="btn"
          disabled={!draft.trim()}
          onClick={() => {
            setIonToken(draft);
            setDraft('');
            setHasToken(true);
          }}
        >
          Guardar
        </button>
        <button
          type="button"
          className="btn"
          disabled={!hasToken}
          onClick={() => {
            clearIonToken();
            setHasToken(false);
          }}
        >
          Borrar
        </button>
        <span className="note">
          Se guarda solo en este navegador: no va en la copia de seguridad, ni a Supabase, ni en el
          informe de rendimiento. Crea en Cesium ion un token solo de lectura (assets:read) para el
          recurso «Google Photorealistic 3D Tiles» y, si puedes, limitado a la dirección de esta
          web.
        </span>
      </div>
      <p className={level === 'ok' ? 'note' : 'msg error'} role="status">
        Este mes, en este navegador: {loads.toLocaleString('es-ES')} de{' '}
        {GOOGLE_MONTHLY_LOADS.toLocaleString('es-ES')} aperturas del paisaje. Cada salida en 3D con
        él abre una (volver de 2D a 3D abre otra). Avisa al 80 % y deja de abrirlo al 95 %. La cifra
        buena es la del panel de tu cuenta de Cesium ion: esta solo cuenta lo de este navegador.
      </p>
      <p className="note">
        Con él activado, Cesium y Google reciben qué zona estás mirando, como cualquier mapa en la
        web. Las teselas no se guardan ni funcionan sin conexión: lo piden las condiciones de
        Google.
      </p>
    </div>
  );
}

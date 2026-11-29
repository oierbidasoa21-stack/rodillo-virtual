import type { ZoneSuggestion } from '../../domain/zones/suggest';
import { THRESHOLD_TEST } from '../../domain/workout/library';
import { type HrZone, findZone } from '../../domain/zones/zones';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import { zoneBpmText } from '../format';
import { zoneColor } from '../zoneStyle';
import { suggestionKey, useZoneSuggestion } from './useZoneSuggestion';

const day = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' });
const one = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const range = (z: HrZone) =>
  z.max === null ? `${z.min}+` : z.min === z.max ? `${z.min}` : `${z.min}–${z.max}`;

function Why({ s, zones }: { s: ZoneSuggestion; zones: readonly HrZone[] }) {
  if (s.kind === 'test') {
    return (
      <p>
        En tu <b>{THRESHOLD_TEST.name}</b> del {day.format(s.dateMs)}, el pulso medio de los últimos
        20′ fue <b>{Math.round(s.bpm)} ppm</b> ({one.format(s.thresholdPer10s)} en 10″). Estas
        serían tus zonas con ese umbral, con la misma forma que las de ahora.
      </p>
    );
  }
  if (s.kind === 'history') {
    return (
      <p>
        El {day.format(s.dateMs)} mantuviste <b>{Math.round(s.bpm)} ppm</b> durante 20′, por encima
        de donde empieza tu Z4 ({findZone(zones, 'Z4').min * 6} ppm). Tu umbral podría ser más alto.
        Lo más fiable es comprobarlo con el <b>{THRESHOLD_TEST.name}</b>.
      </p>
    );
  }
  if (s.kind !== 'effort') return null;
  return (
    <p>
      En {s.hint.hard} de tus {s.hint.rated} últimas sesiones suaves valoradas marcaste un esfuerzo
      de 7 o más. Puede que tus zonas suaves estén altas, o que vayas cansado. Para revisarlas, haz
      el <b>{THRESHOLD_TEST.name}</b> (en Sesiones).
    </p>
  );
}

/**
 * «Sugerencia de zonas» in Ajustes (phase 15b, T20): current and proposed
 * zones side by side, the reason, and «Aplicar» / «Descartar». The app never
 * changes the zones by itself.
 */
export default function ZoneSuggestionCard() {
  const zones = useSettingsStore((s) => s.settings.athlete.hrZonesPer10s);
  const handled = useSettingsStore((s) => s.settings.handledZoneSuggestion);
  const update = useSettingsStore((s) => s.update);
  const updateAthlete = useSettingsStore((s) => s.updateAthlete);
  const showToast = useUiStore((s) => s.showToast);
  const s = useZoneSuggestion(zones);
  if (!s || suggestionKey(s) === handled) return null;
  const dismiss = () => {
    void update({ handledZoneSuggestion: suggestionKey(s) });
    showToast('Sugerencia descartada');
  };

  return (
    <div className="card zone-suggestion" role="region" aria-label="Sugerencia de zonas">
      <h3>Sugerencia de zonas</h3>
      <Why s={s} zones={zones} />
      {s.kind !== 'effort' && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Zona</th>
                <th>Ahora /10″</th>
                <th>Propuesta /10″</th>
                <th>Propuesta ppm</th>
              </tr>
            </thead>
            <tbody>
              {s.zones.map((z, i) => (
                <tr key={z.id}>
                  <td>
                    <b style={{ color: zoneColor(z.id) }}>{z.id}</b>
                  </td>
                  <td className="num">{zones[i] ? range(zones[i]) : '—'}</td>
                  <td className="num">
                    <b>{range(z)}</b>
                  </td>
                  <td className="num nowrap">{zoneBpmText(z)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="actions">
        {s.kind !== 'effort' && (
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              void updateAthlete({ hrZonesPer10s: s.zones });
              void update({ handledZoneSuggestion: suggestionKey(s) });
              showToast('Zonas actualizadas');
            }}
          >
            Aplicar
          </button>
        )}
        <button type="button" className="btn" onClick={dismiss}>
          Descartar
        </button>
      </div>
      <p className="note">La app nunca cambia tus zonas sola: solo las propone.</p>
    </div>
  );
}

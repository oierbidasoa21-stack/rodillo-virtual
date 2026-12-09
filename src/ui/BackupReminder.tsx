import { useState } from 'react';
import { shouldRemindBackup, snoozeUntil } from '../domain/backupReminder';
import { useCloudStore } from '../store/cloudStore';
import { useHistoryStore } from '../store/historyStore';
import { useSettingsStore } from '../store/settingsStore';
import { useUiStore } from '../store/uiStore';

const dayFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' });

/**
 * A gentle notice to export a backup (T19), in Inicio and in Ajustes → Copia de
 * seguridad, only when `shouldRemindBackup` says so. «Exportar ahora» goes to the backup
 * (in Inicio) and «Ahora no» hides it for a week.
 */
export default function BackupReminder({ where }: { where: 'home' | 'settings' }) {
  const sessions = useHistoryStore((s) => s.sessions.length);
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const lastSyncMs = useCloudStore((s) => s.lastSyncMs);
  const setTab = useUiStore((s) => s.setTab);
  // Fixed while the screen is open: the notice is about weeks, not seconds.
  const [now] = useState(() => Date.now());
  const show = shouldRemindBackup({
    sessions,
    lastBackupExportMs: settings.lastBackupExportMs,
    lastSyncMs,
    snoozedUntilMs: settings.backupReminderSnoozedUntilMs,
    nowMs: now,
  });
  if (!show) return null;
  const last = settings.lastBackupExportMs;
  return (
    <div className="msg backup-reminder" role="status">
      <p style={{ margin: '0 0 6px' }}>
        {last
          ? `Tu última copia de seguridad es del ${dayFormat.format(last)}.`
          : 'Aún no has hecho ninguna copia de seguridad.'}{' '}
        Si se borran los datos del navegador, se pierden tus sesiones: exporta una copia y guárdala
        en un sitio tuyo.
      </p>
      <div className="actions">
        {where === 'home' && (
          <button type="button" className="btn primary" onClick={() => setTab('settings')}>
            Exportar ahora
          </button>
        )}
        <button
          type="button"
          className="btn ghost"
          onClick={() => void update({ backupReminderSnoozedUntilMs: snoozeUntil(Date.now()) })}
        >
          Ahora no
        </button>
      </div>
    </div>
  );
}

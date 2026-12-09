import { checkImportSize } from '../../domain/importLimits';
import { useRef, useState } from 'react';
import {
  type ParsedBackup,
  backupFileName,
  exportBackup,
  importBackup,
  parseBackup,
} from '../../storage/backup';
import {
  ENCRYPTION,
  type EncryptedBackup,
  decryptBackup,
  encryptBackup,
  encryptedFileName,
  isEncryptedBackup,
} from '../../storage/encryptedBackup';
import { storage } from '../../storage/repositories';
import { loadAll } from '../../store/loadAll';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import BackupReminder from '../BackupReminder';
import ConfirmButton from '../ConfirmButton';
import { downloadJson, readJsonFile } from '../download';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short' });

/**
 * Full export and import of workouts, history and settings, optionally encrypted with a
 * password (T19). The password is never stored: it lives only in this form until the
 * file is made or opened.
 */
export default function BackupPanel() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [encrypt, setEncrypt] = useState(false);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [locked, setLocked] = useState<EncryptedBackup | null>(null);
  const [unlockWith, setUnlockWith] = useState('');
  const [busy, setBusy] = useState(false);
  const showToast = useUiStore((s) => s.showToast);
  const updateSettings = useSettingsStore((s) => s.update);

  const passwordProblem = !encrypt
    ? null
    : password.length < ENCRYPTION.minPasswordLength
      ? `La contraseña necesita al menos ${ENCRYPTION.minPasswordLength} caracteres.`
      : password !== repeat
        ? 'Las dos contraseñas no coinciden.'
        : null;

  const exportAll = async () => {
    const now = Date.now();
    const backup = await exportBackup(storage, now);
    if (!encrypt) {
      downloadJson(backupFileName(now), backup);
    } else {
      if (passwordProblem) return;
      setBusy(true);
      try {
        downloadJson(encryptedFileName(backupFileName(now)), await encryptBackup(backup, password));
        setPassword('');
        setRepeat('');
        showToast('Copia cifrada exportada');
      } finally {
        setBusy(false);
      }
    }
    // For the reminder (T19): a backup was just made.
    await updateSettings({ lastBackupExportMs: now });
  };

  const accept = (json: unknown) => {
    const result = parseBackup(json);
    if (!result.ok) return setErrors(result.errors);
    setErrors([]);
    setPending(result.value);
  };

  const pick = async (file: File) => {
    setPending(null);
    setLocked(null);
    // The larger limit first (an encrypted backup is a third bigger); a plain one is
    // held to its own limit once it is known not to be encrypted.
    const tooBig = checkImportSize('backupEncrypted', file.size);
    if (tooBig) return setErrors([tooBig]);
    const json = await readJsonFile(file);
    if (json === null) return setErrors(['El archivo no es un JSON válido.']);
    if (isEncryptedBackup(json)) {
      setErrors([]);
      setUnlockWith('');
      return setLocked(json);
    }
    const plainTooBig = checkImportSize('backup', file.size);
    if (plainTooBig) return setErrors([plainTooBig]);
    accept(json);
  };

  const unlock = async () => {
    if (!locked) return;
    setBusy(true);
    try {
      const r = await decryptBackup(locked, unlockWith);
      if (!r.ok) return setErrors([r.error]);
      setLocked(null);
      setUnlockWith('');
      accept(r.value);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!pending) return;
    await importBackup(storage, pending.backup);
    await loadAll();
    setPending(null);
    showToast('Copia restaurada');
  };

  return (
    <>
      <BackupReminder where="settings" />
      <div className="field">
        <label htmlFor="backup-encrypt">Cifrar con contraseña</label>
        <input
          id="backup-encrypt"
          type="checkbox"
          checked={encrypt}
          onChange={(e) => setEncrypt(e.target.checked)}
        />
      </div>
      {encrypt && (
        <>
          <div className="field">
            <label htmlFor="backup-password">Contraseña</label>
            <input
              id="backup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="backup-password-again">Repite la contraseña</label>
            <input
              id="backup-password-again"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
          <p className="note" style={{ margin: 0 }}>
            <b>Si olvidas la contraseña, la copia no se puede abrir</b>: no se guarda en ningún
            sitio, ni siquiera en este navegador. {passwordProblem}
          </p>
        </>
      )}
      <div className="actions">
        <button
          type="button"
          className="btn"
          disabled={busy || !!passwordProblem}
          onClick={() => void exportAll()}
        >
          {encrypt ? (busy ? 'Cifrando…' : 'Exportar copia cifrada') : 'Exportar copia'}
        </button>
        <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()}>
          Importar copia
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void pick(file);
          }}
        />
      </div>

      {locked && (
        <form
          className="msg"
          onSubmit={(e) => {
            e.preventDefault();
            void unlock();
          }}
        >
          <p style={{ margin: '0 0 6px' }}>Es una copia cifrada: escribe su contraseña.</p>
          <div className="field">
            <label htmlFor="backup-unlock">Contraseña de la copia</label>
            <input
              id="backup-unlock"
              type="password"
              autoComplete="current-password"
              value={unlockWith}
              onChange={(e) => setUnlockWith(e.target.value)}
            />
          </div>
          <div className="actions">
            <button type="submit" className="btn primary" disabled={busy || !unlockWith}>
              {busy ? 'Abriendo…' : 'Abrir'}
            </button>
            <button type="button" className="btn ghost" onClick={() => setLocked(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {errors.length > 0 && (
        <div className="msg error" role="alert">
          <p style={{ margin: '0 0 4px' }}>No se ha importado nada:</p>
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {pending && (
        <div className="msg" role="status">
          <p style={{ margin: '0 0 6px' }}>
            Copia
            {pending.backup.exportedAtMs > 0 &&
              ` del ${dateFormat.format(pending.backup.exportedAtMs)}`}
            : {plural(pending.backup.workouts.length, 'sesión propia', 'sesiones propias')},{' '}
            {plural(pending.backup.history.length, 'entrada de historial', 'entradas de historial')}
            , {plural(pending.backup.routes.length, 'ruta importada', 'rutas importadas')} y los
            ajustes (peso, zonas y demás).
          </p>
          {(pending.skipped.workouts > 0 ||
            pending.skipped.history > 0 ||
            pending.skipped.routes > 0 ||
            pending.skipped.recordings > 0) && (
            <p style={{ margin: '0 0 6px' }}>
              No se pueden leer {plural(pending.skipped.workouts, 'sesión', 'sesiones')} y{' '}
              {plural(pending.skipped.history, 'entrada de historial', 'entradas de historial')} del
              archivo; se quedarán fuera.
            </p>
          )}
          <p style={{ margin: '0 0 8px' }}>
            <b>Reemplazará todo lo guardado en este navegador.</b> Si tienes algo que no quieras
            perder, exporta antes una copia.
          </p>
          <div className="actions">
            <ConfirmButton
              label="Reemplazar mis datos"
              className="btn primary"
              onConfirm={() => void restore()}
            />
            <button type="button" className="btn ghost" onClick={() => setPending(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <p className="note" style={{ margin: 0 }}>
        La copia incluye tus datos personales (peso, zonas y entrenamientos). Guárdala fuera del
        repositorio, por ejemplo en la carpeta <code>data/</code>.
      </p>
    </>
  );
}

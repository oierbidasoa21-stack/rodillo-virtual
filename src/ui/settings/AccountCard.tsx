import { type FormEvent, useState } from 'react';
import { CLOUD } from '../../cloud/client';
import { useCloudStore } from '../../store/cloudStore';

const relative = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' });

/** «hace 2 minutos», «ahora». */
function since(ms: number): string {
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return 'ahora mismo';
  if (min < 60) return relative.format(-min, 'minute');
  return relative.format(-Math.round(min / 60), 'hour');
}

/**
 * «Cuenta y sincronización» (Datos en Supabase, #63): sign in with a link sent
 * by email, or sign out. Only in builds with a Supabase project; without one
 * the app is local-only and this does not appear. Signing out never deletes
 * local data.
 */
export default function AccountCard() {
  const {
    status,
    email,
    error,
    sendLink,
    signOut,
    syncing,
    lastSyncMs,
    pending,
    syncError,
    syncNow,
  } = useCloudStore();
  const [address, setAddress] = useState('');
  const [sending, setSending] = useState(false);
  if (!CLOUD || status === 'off') return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    await sendLink(address.trim());
    setSending(false);
  };

  return (
    <>
      <div className="sectionhead">
        <h2>Cuenta y sincronización</h2>
      </div>
      <div className="card account" role="region" aria-label="Cuenta y sincronización">
        {status === 'loading' && <p className="note">Comprobando la sesión…</p>}
        {status === 'signedIn' && (
          <>
            <p>
              Sesión iniciada como <b>{email}</b>. Tus sesiones, historial con grabaciones, rutas,
              planes y ajustes se guardan también en tu proyecto de Supabase, y lo de tus otros
              ordenadores llega aquí.
            </p>
            <p className="sync-status" role="status">
              {syncing
                ? 'Sincronizando…'
                : lastSyncMs
                  ? `Sincronizado ${since(lastSyncMs)}.`
                  : 'Aún sin sincronizar.'}
              {pending > 0 &&
                ` ${pending} ${pending === 1 ? 'cambio pendiente' : 'cambios pendientes'} de subir.`}
            </p>
            {syncError && (
              <p className="msg error" role="alert">
                {syncError} Lo pendiente se sube en cuanto se pueda.
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={syncing}
                onClick={() => void syncNow()}
              >
                Sincronizar ahora
              </button>
              <button type="button" className="btn" onClick={() => void signOut()}>
                Cerrar sesión
              </button>
            </div>
            <p className="note">
              Cerrar sesión no borra nada de este navegador. Sin conexión todo sigue funcionando:
              los cambios esperan y se suben al volver. Los paisajes descargados no se suben (se
              pueden volver a bajar).
            </p>
          </>
        )}
        {(status === 'signedOut' || status === 'linkSent') && (
          <form onSubmit={(e) => void submit(e)}>
            <p>
              Inicia sesión con tu correo para guardar una copia de tus datos en tu proyecto de
              Supabase. Te llega un enlace: ábrelo en este mismo navegador. Sin sesión, todo sigue
              funcionando igual, solo en este navegador.
            </p>
            <div className="field">
              <label htmlFor="cloud-email">Correo</label>
              <input
                id="cloud-email"
                type="email"
                required
                autoComplete="email"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="actions">
              <button type="submit" className="btn primary" disabled={sending || !address.trim()}>
                {sending ? 'Enviando…' : 'Enviar enlace'}
              </button>
            </div>
            {status === 'linkSent' && (
              <p className="msg" role="status">
                Te hemos enviado un enlace a <b>{email}</b>. Ábrelo en este navegador para entrar.
              </p>
            )}
          </form>
        )}
        {error && (
          <p className="msg error" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}

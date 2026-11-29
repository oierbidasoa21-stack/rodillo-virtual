import { type FormEvent, useState } from 'react';
import { CLOUD } from '../../cloud/client';
import { useCloudStore } from '../../store/cloudStore';

/**
 * «Cuenta y sincronización» (Datos en Supabase, #63): sign in with a link sent
 * by email, or sign out. Only in builds with a Supabase project; without one
 * the app is local-only and this does not appear. Signing out never deletes
 * local data.
 */
export default function AccountCard() {
  const { status, email, error, sendLink, signOut } = useCloudStore();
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
              Sesión iniciada como <b>{email}</b>. La sincronización de tus datos con tu proyecto de
              Supabase llega en el siguiente paso de la fase (ver el ROADMAP).
            </p>
            <div className="actions">
              <button type="button" className="btn" onClick={() => void signOut()}>
                Cerrar sesión
              </button>
            </div>
            <p className="note">Cerrar sesión no borra nada de este navegador.</p>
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

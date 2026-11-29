// Datos en Supabase · paso 3: inicio de sesión con enlace mágico, contra el Supabase LOCAL
// de la CLI (no el proyecto del usuario). El correo es inventado y lo recoge Mailpit.
// Comprueba: la tarjeta «Cuenta y sincronización» sale, «Enviar enlace» manda el correo,
// abrir el enlace deja la sesión iniciada, recargar la mantiene, «Cerrar sesión» la quita
// sin tocar los datos locales, y la CSP no bloquea nada.
// Uso:
//   npx -y supabase@3.4.0 start
//   VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=<publishable de la CLI> \
//     npm run build && npx vite preview --port 4173
//   OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const MAILPIT = 'http://127.0.0.1:54324';
const EMAIL = `prueba-${Date.now()}@example.test`;

async function magicLink() {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${EMAIL}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
      const link = /https?:\/\/[^\s"<>]+\/auth\/v1\/verify[^\s"<>]+/.exec(
        msg.Text ?? msg.HTML,
      )?.[0];
      if (link) return link.replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('No ha llegado el correo del enlace');
}

export default async function run(page) {
  const errors = [];
  const csp = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    (m.text().includes('Content Security Policy') ? csp : errors).push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  const card = page.getByRole('region', { name: 'Cuenta y sincronización' });
  await card.getByLabel('Correo').waitFor({ timeout: 15_000 });
  await card.getByLabel('Correo').fill(EMAIL);
  await card.getByRole('button', { name: 'Enviar enlace' }).click();
  await card.getByRole('status').waitFor({ timeout: 15_000 });
  const sent = await card.getByRole('status').innerText();
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${OUT}/28-cuenta-enlace.png` });

  // Abrir el enlace del correo vuelve a la app con la sesión iniciada.
  await page.goto(await magicLink());
  await page.waitForURL(/localhost:4173\/rodillo-virtual\//, { timeout: 15_000 });
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await card.getByText('Sesión iniciada como').waitFor({ timeout: 15_000 });
  const signedIn = await card.innerText();
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${OUT}/29-cuenta-sesion.png` });

  // Recargar mantiene la sesión.
  await page.reload();
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await card.getByText('Sesión iniciada como').waitFor({ timeout: 15_000 });
  const afterReload = true;

  // Cerrar sesión: vuelve el formulario y los datos locales siguen ahí.
  const countHistory = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const open = indexedDB.open('rodillo-virtual');
          open.onsuccess = () => {
            const r = open.result.transaction('history').objectStore('history').count();
            r.onsuccess = () => resolve(r.result);
          };
        }),
    );
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onsuccess = () => {
          const tx = open.result.transaction('history', 'readwrite');
          tx.objectStore('history').put({
            id: 'prueba-local',
            dateMs: 1,
            workoutName: 'Inventada',
          });
          tx.oncomplete = () => resolve(true);
        };
      }),
  );
  const historyBefore = await countHistory();
  await card.getByRole('button', { name: 'Cerrar sesión' }).click();
  await card.getByLabel('Correo').waitFor({ timeout: 15_000 });
  const historyAfterSignOut = await countHistory();
  return {
    email: EMAIL,
    sent,
    signedIn,
    afterReload,
    historyBefore,
    historyAfterSignOut,
    csp,
    errors,
  };
}

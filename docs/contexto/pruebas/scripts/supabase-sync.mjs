// Datos en Supabase · paso 4: sincronización entre dos «ordenadores» (dos contextos del
// navegador, cada uno con su IndexedDB) contra el Supabase LOCAL de la CLI, con el mismo
// correo inventado. Comprueba:
//   1. A tiene una sesión en su historial (sembrada antes de entrar) y la sube al entrar;
//   2. B entra y la recibe;
//   3. B cambia el peso en Ajustes y, a los pocos segundos, se sube solo; A lo recibe;
//   4. A sin conexión: cambia el peso, el aviso lo dice y el cambio queda pendiente;
//      al volver la conexión se sube solo y B lo recibe;
//   5. ningún dato local se pierde y la CSP no bloquea nada.
// Guarda la captura del manual 29-cuenta-sesion (la tarjeta sincronizada).
// Uso: como supabase-login.mjs (supabase start, build con VITE_SUPABASE_URL y la clave
// publishable de la CLI, vite preview en 4173).
const OUT = process.env.OUT ?? '.';
const MAILPIT = 'http://127.0.0.1:54324';
const EMAIL = `sync-${Date.now()}@example.test`;

async function magicLink(after) {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${EMAIL}`)).json();
    const msg = (list.messages ?? []).find((m) => Date.parse(m.Created) > after);
    if (msg) {
      const full = await (await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`)).json();
      const link = /https?:\/\/[^\s"<>]+\/auth\/v1\/verify[^\s"<>]+/.exec(
        full.Text ?? full.HTML,
      )?.[0];
      if (link) return link.replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('No ha llegado el correo del enlace');
}

function watch(page, label, sink) {
  page.on('pageerror', (e) => sink.errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (t.includes('Content Security Policy')) sink.csp.push(`${label}: ${t}`);
    // The offline step makes fetches fail on purpose.
    else if (!/Failed to fetch|ERR_INTERNET_DISCONNECTED/.test(t))
      sink.errors.push(`${label}: ${t}`);
  });
}

async function signIn(page, url) {
  await page.goto(url);
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  const card = page.getByRole('region', { name: 'Cuenta y sincronización' });
  const since = Date.now() - 1000;
  await card.getByLabel('Correo').fill(EMAIL);
  await card.getByRole('button', { name: 'Enviar enlace' }).click();
  // Supabase refuses a second link for the same address within a short time: wait and retry once.
  const throttled = await card
    .getByText('Acabas de pedir un enlace')
    .waitFor({ timeout: 3_000 })
    .then(() => true)
    .catch(() => false);
  if (throttled) {
    await page.waitForTimeout(3_000);
    await card.getByRole('button', { name: 'Enviar enlace' }).click();
  }
  await card
    .getByText('Te hemos enviado un enlace')
    .waitFor({ timeout: 15_000 })
    .catch(async () => {
      throw new Error(`No se envió el enlace: ${await card.innerText()}`);
    });
  await page.goto(await magicLink(since));
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await card.getByText('Sesión iniciada como').waitFor({ timeout: 15_000 });
  return card;
}

const historyIds = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onsuccess = () => {
          const r = open.result.transaction('history').objectStore('history').getAllKeys();
          r.onsuccess = () => resolve(r.result);
        };
      }),
  );

async function setWeight(page, kg) {
  const input = page.locator('#weight');
  await input.fill(String(kg));
  await input.press('Enter');
  await input.blur();
}

const synced = (card) =>
  card
    .getByRole('status')
    .filter({ hasText: /Sincronizado/ })
    .first()
    .waitFor({ timeout: 20_000 });

export default async function run(page) {
  const sink = { errors: [], csp: [] };
  const url = page.url();
  watch(page, 'A', sink);
  await page.setViewportSize({ width: 1280, height: 900 });

  // 1 · A, antes de entrar, tiene una sesión inventada en su historial.
  await page.reload();
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onsuccess = () => {
          const tx = open.result.transaction('history', 'readwrite');
          tx.objectStore('history').put({
            id: 'prueba-a',
            dateMs: Date.now() - 3_600_000,
            workoutName: 'Fondo Z2',
            durationSec: 3600,
            load: 120,
            kcalEstimated: 500,
            plannedSecByZone: { Z1: 600, Z2: 3000, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
            actualSecByZone: { Z1: 600, Z2: 3000, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
            counts: [],
          });
          tx.oncomplete = () => resolve(true);
        };
      }),
  );
  const cardA = await signIn(page, url);
  await synced(cardA);

  // 2 · B entra con el mismo correo y recibe la sesión de A.
  const ctxB = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1280, height: 900 } });
  const pageB = await ctxB.newPage();
  watch(pageB, 'B', sink);
  const cardB = await signIn(pageB, url);
  await synced(cardB);
  const historyOnB = await historyIds(pageB);

  // 3 · B cambia el peso: se sube solo a los pocos segundos; A lo recibe.
  await setWeight(pageB, 71);
  await pageB.waitForTimeout(8_000);
  const pendingOnBAfterAuto = await cardB.getByRole('status').innerText();
  await cardA.getByRole('button', { name: 'Sincronizar ahora' }).click();
  await synced(cardA);
  await page.waitForTimeout(500);
  const weightOnA = await page.locator('#weight').inputValue();

  // 4 · A sin conexión: el cambio espera; al volver, se sube solo y B lo recibe.
  await page.context().setOffline(true);
  await setWeight(page, 69);
  await cardA.getByRole('button', { name: 'Sincronizar ahora' }).click();
  await cardA.getByRole('alert').waitFor({ timeout: 20_000 });
  const offlineAlert = await cardA.getByRole('alert').innerText();
  const offlineStatus = await cardA.getByRole('status').innerText();
  await page.context().setOffline(false);
  await page.waitForTimeout(6_000);
  const backOnlineStatus = await cardA.getByRole('status').innerText();
  await cardB.getByRole('button', { name: 'Sincronizar ahora' }).click();
  await synced(cardB);
  await pageB.waitForTimeout(500);
  const weightOnB = await pageB.locator('#weight').inputValue();

  await cardA.scrollIntoViewIfNeeded();
  await cardA.screenshot({ path: `${OUT}/29-cuenta-sesion.png` });
  const historyOnA = await historyIds(page);
  await ctxB.close();
  return {
    historyOnB,
    pendingOnBAfterAuto,
    weightOnA,
    offlineAlert,
    offlineStatus,
    backOnlineStatus,
    weightOnB,
    historyOnA,
    ...sink,
  };
}

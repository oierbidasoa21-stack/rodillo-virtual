// Datos en Supabase · cierre: la web publicada con el proyecto del usuario.
// No pide ningún enlace (no crea usuarios ni gasta correos en el proyecto real): comprueba
// que la tarjeta «Cuenta y sincronización» sale y su librería carga sin error, que la CSP
// de la página incluye el origen del proyecto, y que desde la página se llega al proyecto
// (salud de la autenticación) sin violaciones de CSP. Sin datos del usuario en el script:
// el origen se lee de la propia página.
// Uso: OUT=<carpeta> node <runner> https://oierbidasoa21-stack.github.io/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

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
  const policy = await page.evaluate(
    () => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? '',
  );
  const origin = /connect-src[^;]*?(https:\/\/[a-z0-9]+\.supabase\.co)/.exec(policy)?.[1] ?? null;

  await page.getByRole('tab', { name: 'Ajustes' }).click();
  const card = page.getByRole('region', { name: 'Cuenta y sincronización' });
  await card.getByLabel('Correo').waitFor({ timeout: 20_000 });
  const cardText = await card.innerText();
  const supabaseChunkLoaded = await page.evaluate(() =>
    performance.getEntriesByType('resource').some((r) => /assets\/supabase-.*\.js/.test(r.name)),
  );
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${OUT}/supabase-pages.png` });

  // From the page, under its CSP: the project's auth health. Without the public key the project
  // answers 401: any HTTP answer proves the CSP lets the page reach it (a block throws instead).
  const health = origin
    ? await page.evaluate(async (o) => {
        try {
          const r = await fetch(`${o}/auth/v1/health`);
          return r.status;
        } catch (e) {
          return String(e);
        }
      }, origin)
    : null;

  const reachable = typeof health === 'number';
  // That expected 401 also shows up in the console: it is not an app error.
  const appErrors = errors.filter((e) => !/status of 401/.test(e));
  return {
    originInCsp: !!origin,
    cardText,
    supabaseChunkLoaded,
    health,
    reachable,
    csp,
    errors: appErrors,
  };
}

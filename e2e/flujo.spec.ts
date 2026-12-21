import { expect, test } from '@playwright/test';
import { ROUTE_NAME, fakeOutsideServices, routeGpx } from './fixtures';

/**
 * The whole app from end to end (T25, 2), with invented data only: import a route, download
 * its real landscape, watch it in the 3D demo with its buildings, ride it for a minute and
 * a half with simulated sensors, see the summary and find the ride in the history. If any
 * step breaks, the PR fails.
 */
test('importar, paisaje, demo 3D, salida, resumen e historial', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fakeOutsideServices(page);
  await page.goto('./');
  const nav = (name: string) => page.locator('.topnav').getByRole('tab', { name });

  // 1. Import the route.
  await nav('Rutas').click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'ruta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(routeGpx()),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: ROUTE_NAME }) });
  await expect(card).toBeVisible();

  // 2. Download its landscape: relief, photo and OpenStreetMap, all invented here.
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await expect(card.getByText('descargado el')).toBeVisible({ timeout: 120_000 });
  await expect(card.locator('.landscape')).toContainText('4 edificios');

  // 3. The 3D demo of it: real landscape, credited (and OpenStreetMap's buildings).
  // The demo picks the route with the latest real landscape by default (T25, 1).
  await expect(page.getByLabel('Ruta de la demo').locator('option:checked')).toHaveText(ROUTE_NAME);
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await expect(page.locator('.world-canvas canvas')).toBeVisible();
  await expect(page.locator('.world-kind')).toHaveText(/paisaje real/i);
  await expect(page.locator('.world-attribution')).toContainText('OpenStreetMap');
  await page.waitForTimeout(3_000);
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  // 4. A real ride with simulated sensors, on a fake clock so it takes no real time.
  await page.clock.install();
  await page.reload();
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#simulate').check();
  await page.getByRole('tab', { name: 'Sensores' }).first().click();
  {
    // Sections load on demand (T25): wait for the cards. Exact, so the top bar's
    // «…sin conectar» button does not match.
    const connect = page.getByRole('button', { name: 'Conectar', exact: true });
    await connect.first().waitFor();
    // Each click turns its button into «Desconectar»: always take the first one left.
    for (let i = 0; i < 3 && (await connect.count()); i++) await connect.first().click();
  }
  await page.clock.runFor(3_000);
  await nav('Rutas').click();
  await card.getByRole('button', { name: 'Rodar', exact: true }).click();
  await page.locator('.controls .btn.primary').click();
  // Ride in 2D: moving the clock with the 3D view open would draw thousands of frames.
  await page.getByRole('button', { name: 'Vista 2D' }).click();
  await page.clock.runFor(90_000);
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: /Terminar\? Pulsa otra vez/ }).click();
  await page.clock.runFor(1_000);

  // 5. The summary, then the ride in the history.
  const summary = page.locator('.sheet').filter({ hasText: 'Tiempo' }).first();
  await expect(summary).toBeVisible();
  await expect(summary).toContainText(ROUTE_NAME);
  await page.locator('.sheet-top .btn.primary').first().click();
  await nav('Historial').click();
  await expect(page.locator('tr.clickable').first()).toContainText(ROUTE_NAME);

  expect(errors).toEqual([]);
});

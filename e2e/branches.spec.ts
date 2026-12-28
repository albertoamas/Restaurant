import type { Page } from '@playwright/test';
import { expect, test, type Shop } from './fixtures';

/** Entra por el login y no con `enterAs`, que fija la sucursal en cada recarga. */
async function login(page: Page, who: Shop['owner']) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(who.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/pos');
}

const stored = (page: Page) => page.evaluate(() => localStorage.getItem('pos_branch'));
const ask = (page: Page) => page.getByRole('dialog', { name: '¿Dónde vas a vender?' });
const product = (page: Page) => page.getByTestId('product-card').first();

test.describe('Sucursal elegida', () => {
  test.use({ viewport: { width: 390, height: 800 } });
  test.beforeEach(({ shop }) => shop.api('POST', '/branches', { name: 'Norte' }));

  test('al entrar pregunta dónde vender, y el cobro dice la sucursal', async ({ page, shop }) => {
    await login(page, shop.owner);
    await ask(page).getByRole('button', { name: 'Norte' }).click();
    await expect(ask(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Sucursal: Norte. Cambiar' })).toBeVisible();

    await product(page).click();
    await page.getByRole('button', { name: 'Ver pedido' }).click();
    await page.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByRole('dialog').getByText('En Norte')).toBeVisible();
  });

  test('sin elegir no arma pedidos: tocar un producto vuelve a preguntar', async ({ page, shop }) => {
    await login(page, shop.owner);
    await ask(page).getByRole('button', { name: 'Cerrar' }).click();
    await product(page).click();
    await expect(ask(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver pedido' })).toBeHidden();
  });

  test('cambiar con un pedido a medias avisa antes de borrarlo', async ({ page, shop }) => {
    await login(page, shop.owner);
    await ask(page).getByRole('button', { name: 'Norte' }).click();
    await product(page).click();
    const change = async () => {
      await page.getByRole('button', { name: 'Sucursal: Norte. Cambiar' }).click();
      await page.getByRole('menuitem', { name: 'Todas las sucursales' }).click();
    };
    const warning = page.getByRole('dialog', { name: 'Cambiar de sucursal' });

    await change();
    await expect(warning).toContainText('Tienes 1 producto');
    await warning.getByRole('button', { name: 'Seguir aquí' }).click();
    await expect(page.getByRole('button', { name: 'Ver pedido' })).toBeVisible();

    await change();
    await warning.getByRole('button', { name: 'Cambiar y borrar' }).click();
    await expect(page.getByRole('button', { name: 'Ver pedido' })).toBeHidden();
  });

  test('si la lista de sucursales no carga, la elegida no se pierde', async ({ page, shop }) => {
    await login(page, shop.owner);
    await ask(page).getByRole('button', { name: 'Norte' }).click();
    const chosen = await stored(page);
    expect(chosen).toBeTruthy();

    let failures = 0;
    await page.route('**/api/v1/branches*', (route) => { failures++; return route.fulfill({ status: 503, body: '{}' }); });
    await page.reload();
    await expect(product(page)).toBeVisible();
    // La consulta se reintenta una vez antes de darse por fallida.
    await expect.poll(() => failures).toBeGreaterThan(1);
    await page.waitForTimeout(300);
    expect(await stored(page)).toBe(chosen);
    await expect(ask(page)).toBeHidden();
  });

  test('cerrar sesión recuerda la sucursal, y el cajero entra directo a la suya', async ({ page, shop }) => {
    await login(page, shop.owner);
    await ask(page).getByRole('button', { name: 'Norte' }).click();
    const logout = async () => { await page.goto('/account'); await page.getByRole('button', { name: 'Cerrar sesión' }).last().click(); await page.waitForURL('**/login'); };
    await logout();

    await login(page, shop.cashier);
    await product(page).click();
    await expect(page.getByRole('button', { name: 'Ver pedido' })).toBeVisible();
    await expect(ask(page)).toBeHidden();
    await logout();

    await login(page, shop.owner);
    await expect(page.getByRole('button', { name: 'Sucursal: Norte. Cambiar' })).toBeVisible();
    await expect(ask(page)).toBeHidden();
  });
});

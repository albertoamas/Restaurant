import type { Page } from '@playwright/test';
import { ADMIN_SECRET } from './env';
import { enterAs, expect, randomIp, test, type Shop } from './fixtures';

/** Abre la ficha del negocio en /admin y devuelve su ventana. */
async function openSheet(page: Page, shop: Shop) {
  // El panel admite pocas consultas por minuto y por IP: cada prueba sale de otra.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await page.goto('/admin');
  await page.locator('input[type=password]').fill(ADMIN_SECRET);
  await page.keyboard.press('Enter');
  await page.getByText(shop.owner.email).first().click();
  return page.getByRole('dialog').first();
}

const nameOf = async (shop: Shop) => (await shop.api<{ tenantName: string }>('GET', '/auth/me')).tenantName;

test.describe('Administración', () => {
  test('cambia los datos del dueño en su ficha', async ({ page, shop }) => {
    const sheet = await openSheet(page, shop);
    await sheet.getByRole('radio', { name: 'Dueño' }).click();
    await sheet.getByRole('button', { name: 'Editar datos' }).click();
    await sheet.getByLabel('Nombre').fill('Ana Rojas');
    await sheet.getByLabel('Correo').fill(`ana-${shop.owner.email}`);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(sheet.getByText('Ana Rojas')).toBeVisible();
    await expect(sheet.getByText(`ana-${shop.owner.email}`)).toBeVisible();
  });

  test('reiniciar vacía las ventas en la pantalla abierta del dueño y conserva los productos', async ({ page, shop, browser }) => {
    await shop.api('POST', `/cash-sessions/open?branchId=${shop.branchId}`, { openingAmount: 100 });
    await shop.api('POST', '/orders', { branchId: shop.branchId, type: 'DINE_IN', items: [{ productId: shop.productId, quantity: 1 }] });
    await enterAs(page, shop, 'owner', '/orders');
    await expect(page.getByText('#1').first()).toBeVisible();

    const admin = await (await browser.newContext()).newPage();
    const sheet = await openSheet(admin, shop);
    await sheet.getByRole('radio', { name: 'Datos' }).click();
    await expect(sheet.getByRole('button', { name: /Eliminar negocio/ })).toBeDisabled();
    await sheet.getByRole('button', { name: /Reiniciar negocio/ }).click();
    const modal = admin.getByRole('dialog').last();
    const confirm = modal.getByRole('button', { name: 'Reiniciar' });
    await expect(confirm).toBeDisabled();
    await modal.getByRole('textbox').fill(await nameOf(shop));
    await confirm.click();

    await expect(page.getByText('#1')).toHaveCount(0);
    expect(await shop.api<unknown[]>('GET', '/products')).toHaveLength(1);
  });

  test('eliminar pide suspender, saca al dueño y quita el negocio de la lista', async ({ page, shop }) => {
    const sheet = await openSheet(page, shop);
    await sheet.getByRole('button', { name: /Suspender negocio/ }).click();
    await page.getByRole('button', { name: 'Suspender', exact: true }).click();
    await expect(sheet.getByText('Suspendido')).toBeVisible();
    await sheet.getByRole('radio', { name: 'Datos' }).click();
    await sheet.getByRole('button', { name: /Eliminar negocio/ }).click();
    const modal = page.getByRole('dialog').last();
    await modal.getByRole('textbox').fill(await nameOfRow(page));
    await modal.getByRole('button', { name: 'Eliminar para siempre' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText(shop.owner.email)).toHaveCount(0);
    await expect(shop.api('GET', '/auth/me')).rejects.toThrow('401');
  });
});

/** El título de la ventana lleva el nombre: el dueño suspendido ya no puede consultarlo. */
async function nameOfRow(page: Page) {
  const title = await page.getByRole('heading', { name: /^Eliminar Negocio/ }).innerText();
  return title.replace(/^eliminar /i, '');
}

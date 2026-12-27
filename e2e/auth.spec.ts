import { enterAs, expect, test } from './fixtures';

test.describe('Autenticación', () => {
  test('el dueño entra y llega a Vender', async ({ page, shop }) => {
    await page.goto('/login');
    await page.getByLabel(/correo/i).fill(shop.owner.email);
    await page.getByLabel('Contraseña', { exact: true }).fill(shop.owner.password);
    await page.getByRole('button', { name: /ingresar|entrar/i }).click();
    await expect(page).toHaveURL(/\/pos/);
    await expect(page.getByTestId('product-card')).toHaveCount(1);
  });

  test('con la contraseña incorrecta explica el error y no entra', async ({ page, shop }) => {
    await page.goto('/login');
    await page.getByLabel(/correo/i).fill(shop.owner.email);
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
    await page.getByRole('button', { name: /ingresar|entrar/i }).click();
    await expect(page.getByRole('alert')).toContainText(/contraseña/i);
    await expect(page).toHaveURL(/\/login/);
  });

  test('el dueño cambia su correo en Mi cuenta y entra con el nuevo', async ({ page, shop }) => {
    const email = `nuevo-${shop.owner.email}`;
    await enterAs(page, shop, 'owner', '/account');
    await page.getByRole('button', { name: 'Cambiar correo' }).click();
    const modal = page.getByRole('dialog');
    await modal.getByLabel('Correo nuevo').fill(email);
    await modal.getByLabel('Contraseña actual', { exact: true }).fill(shop.owner.password);
    await modal.getByRole('button', { name: 'Guardar correo' }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Cerrar sesión' }).last().click();
    await page.getByLabel(/correo/i).fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(shop.owner.password);
    await page.getByRole('button', { name: /ingresar|entrar/i }).click();
    await expect(page).toHaveURL(/\/pos/);
  });

  test('sin sesión, Pedidos manda al ingreso', async ({ page }) => {
    await page.goto('/orders');
    await expect(page).toHaveURL(/\/login/);
  });

  test('la cajera no entra a Reportes', async ({ page, shop }) => {
    await enterAs(page, shop, 'cashier', '/report');
    await expect(page).toHaveURL(/\/pos/);
  });
});

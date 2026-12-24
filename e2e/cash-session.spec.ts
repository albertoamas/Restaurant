import { enterAs, expect, startSale, test } from './fixtures';

test.describe('Caja', () => {
  test('abrir, vender en efectivo y cerrar: el resultado cuadra con lo contado', async ({ page, shop }) => {
    await enterAs(page, shop, 'owner', '/cash');
    await page.getByRole('button', { name: /abrir caja/i }).click();
    const opening = page.getByRole('dialog');
    await opening.getByLabel('Efectivo en el cajón').fill('100');
    await opening.getByRole('button', { name: /^abrir caja$/i }).click();
    await expect(page.getByRole('button', { name: /cerrar caja/i })).toBeVisible();

    await page.goto('/pos');
    const payment = await startSale(page);
    await payment.getByRole('radiogroup', { name: 'Método de pago' }).getByRole('radio', { name: /efectivo/i }).click();
    await payment.getByRole('button', { name: 'Exacto' }).click();
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByRole('dialog', { name: 'Pedido creado' })).toBeVisible();

    await page.goto('/cash');
    await page.getByRole('button', { name: /cerrar caja/i }).click();
    const closing = page.getByRole('dialog');
    await closing.getByLabel(/efectivo contado/i).fill('135');
    // 100 iniciales + 40 de la venta = 140 esperados.
    await expect(closing.getByText('Faltan Bs 5.00')).toBeVisible();
    await closing.getByLabel(/efectivo contado/i).fill('140');
    await expect(closing.getByText('Cuadra')).toBeVisible();
    await closing.getByRole('button', { name: /^cerrar caja$/i }).click();

    await expect(page.getByText('Últimos cierres')).toBeVisible();
    await expect(page.getByText('Cuadra').first()).toBeVisible();
  });

  test('con la caja cerrada no se cobra en efectivo y lo explica', async ({ page, shop }) => {
    await enterAs(page, shop, 'cashier', '/pos');
    const payment = await startSale(page);
    await payment.getByRole('radiogroup', { name: 'Método de pago' }).getByRole('radio', { name: /efectivo/i }).click();
    await payment.getByRole('button', { name: 'Exacto' }).click();
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByText(/no hay caja abierta/i)).toBeVisible();
    expect((await shop.api<{ total: number }>('GET', '/orders')).total).toBe(0);
  });
});

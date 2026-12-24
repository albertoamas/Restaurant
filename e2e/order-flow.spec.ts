import { enterAs, expect, startSale, test } from './fixtures';

test.describe('Flujo de pedido', () => {
  test('vender con QR crea el pedido y aparece cobrado en Pedidos', async ({ page, shop }) => {
    await enterAs(page, shop, 'cashier', '/pos');
    const payment = await startSale(page);
    await payment.getByRole('radiogroup', { name: 'Método de pago' }).getByRole('radio', { name: /qr/i }).click();
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByRole('dialog', { name: 'Pedido creado' })).toContainText('#1');

    const { data } = await shop.api<{ data: { total: number; isPaid: boolean; payments: { method: string }[] }[] }>('GET', '/orders');
    expect(data).toEqual([expect.objectContaining({ total: 40, isPaid: true, payments: [expect.objectContaining({ method: 'QR' })] })]);

    await page.goto('/orders');
    await expect(page.getByRole('article', { name: 'Pedido #1' })).toContainText('Silpancho');
  });

  test('si se corta internet al cobrar, volver a cobrar no duplica el pedido', async ({ page, shop }) => {
    await enterAs(page, shop, 'cashier', '/pos');
    // El pedido llega al servidor y la respuesta se pierde en el camino, solo la primera vez.
    let lost = false;
    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() !== 'POST' || lost) return route.fallback();
      lost = true;
      await route.fetch();
      await route.abort('connectionreset');
    });

    const payment = await startSale(page);
    await payment.getByRole('radiogroup', { name: 'Método de pago' }).getByRole('radio', { name: /qr/i }).click();
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect.poll(() => lost).toBe(true);
    // La venta sigue en pantalla: el cajero cobra otra vez.
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByRole('dialog', { name: 'Pedido creado' })).toContainText('#1');

    expect((await shop.api<{ total: number }>('GET', '/orders')).total).toBe(1);
  });

  test('un pedido nuevo llega solo a la pantalla de Cocina y avanza', async ({ page, shop }) => {
    await enterAs(page, shop, 'owner', '/kitchen');
    await expect(page.getByText('Por preparar').first()).toBeVisible();
    await shop.api('POST', '/orders', {
      branchId: shop.branchId, type: 'DINE_IN', items: [{ productId: shop.productId, quantity: 2 }],
    });
    // Sin recargar: llega por el socket.
    await expect(page.getByText('Silpancho')).toBeVisible();
    await page.getByRole('button', { name: 'Preparar, pedido #1' }).click();
    await expect(page.getByRole('button', { name: 'Entregar, pedido #1' })).toBeVisible();
  });

  test('cancelar pide el motivo y queda a la vista quién fue', async ({ page, shop }) => {
    await shop.api('POST', '/orders', { branchId: shop.branchId, type: 'DINE_IN', items: [{ productId: shop.productId, quantity: 1 }] });
    await enterAs(page, shop, 'cashier', '/orders');
    await page.getByRole('button', { name: 'Más acciones del pedido #1' }).click();
    await page.getByRole('menuitem', { name: 'Cancelar pedido' }).click();

    const dialog = page.getByRole('dialog', { name: 'Cancelar pedido #1' });
    await expect(dialog.getByRole('button', { name: 'Cancelar pedido' })).toBeDisabled();
    await dialog.getByLabel('Motivo').fill('Se fue el cliente');
    await dialog.getByRole('button', { name: 'Cancelar pedido' }).click();

    await expect(page.getByRole('article', { name: 'Pedido #1' })).toContainText('Cajera: Se fue el cliente');
  });
});

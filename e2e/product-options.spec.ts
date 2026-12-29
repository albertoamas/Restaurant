import { enterAs, expect, test } from './fixtures';

test.describe('Productos con opciones (heladería)', () => {
  test('la dueña crea los sabores y los pide en un producto', async ({ page, shop }) => {
    await enterAs(page, shop, 'owner', '/products');
    await page.getByRole('radio', { name: 'Opciones' }).click();
    await page.getByRole('button', { name: 'Nueva lista' }).click();
    const list = page.getByRole('dialog', { name: 'Nueva lista' });
    await list.getByLabel('Nombre de la lista').fill('Sabores');
    // Escribir y Enter: pasa a la fila siguiente y, en la última, agrega otra.
    await list.getByLabel('Nombre de la opción 1').click();
    for (const flavor of ['Chocolate', 'Frutilla', 'Menta', 'Coco']) {
      await page.keyboard.type(flavor);
      await page.keyboard.press('Enter');
    }
    // Una lista copiada entra una por fila.
    await list.getByLabel('Nombre de la opción 5').evaluate((el) => {
      const data = new DataTransfer();
      data.setData('text', 'Oreo\nLimón\n');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    // El campo del precio aparece solo donde se pide, y vacío se vuelve a esconder.
    await expect(list.getByLabel(/^Precio extra de/)).toHaveCount(0);
    await list.getByRole('button', { name: 'Agregar precio extra a Coco' }).click();
    await expect(list.getByLabel('Precio extra de Coco')).toBeFocused();
    await page.keyboard.type('2');
    await list.getByRole('button', { name: 'Agregar precio extra a Oreo' }).click();
    await list.getByLabel('Nombre de la lista').click();
    await expect(list.getByLabel(/^Precio extra de/)).toHaveCount(1);
    await list.getByRole('switch', { name: 'Menta disponible' }).click();
    await list.getByRole('button', { name: 'Quitar Frutilla' }).click();

    await list.getByRole('button', { name: 'Crear lista' }).click();
    await expect(page.getByRole('button', { name: 'Editar Sabores' })).toContainText('5 opciones, 1 agotada');
    const [saved] = await shop.api<{ options: { name: string; extraPrice: number; isActive: boolean }[] }[]>('GET', '/option-groups');
    expect(saved.options.map((o) => [o.name, o.extraPrice, o.isActive])).toEqual([['Chocolate', 0, true], ['Menta', 0, false], ['Coco', 2, true], ['Oreo', 0, true], ['Limón', 0, true]]);

    await page.getByRole('radio', { name: 'Productos' }).click();
    await page.getByRole('button', { name: 'Editar Silpancho' }).click();
    const form = page.getByRole('dialog', { name: 'Editar Silpancho' });
    // Se agrega en la ficha del producto, que solo muestra las suyas.
    await form.getByLabel('Agregar opciones').selectOption({ label: 'Sabores' });
    await form.getByLabel('Sabores: cuántas se eligen').selectOption('Elige 2');
    await form.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(form).toBeHidden();
    const product = await shop.api<{ optionGroups: object[] }>('GET', `/products/${shop.productId}`);
    expect(product.optionGroups).toEqual([expect.objectContaining({ required: true, choose: 2 })]);

    await page.getByRole('radio', { name: 'Opciones' }).click();
    await page.getByRole('button', { name: 'Editar Sabores' }).click();
    await page.getByRole('button', { name: 'Eliminar Sabores' }).click();
    await page.getByRole('button', { name: 'Eliminar lista' }).last().click();
    await expect(page.getByText('Todavía no tienes listas')).toBeVisible();
  });

  test('hamburguesa: término obligatorio, salsas y extras opcionales', async ({ page, shop }) => {
    const make = (name: string, options: object[]) => shop.api<{ id: string }>('POST', '/option-groups', { name, options });
    const extras = await make('Extras', [{ name: 'Queso', extraPrice: 5 }, { name: 'Tocino', extraPrice: 7 }]);
    const point = await make('Término', [{ name: 'Jugoso' }, { name: 'A punto' }]);
    await shop.api('PATCH', `/products/${shop.productId}`, {
      optionGroups: [{ groupId: extras.id, required: false, choose: null }, { groupId: point.id, required: true, choose: 1 }],
    });
    await enterAs(page, shop, 'cashier', '/pos');
    await page.getByTestId('product-card').first().click();
    const dialog = page.getByRole('dialog', { name: 'Silpancho' });
    await expect(dialog.getByRole('button', { name: 'Falta elegir: Término' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Jugoso' }).click();
    await dialog.getByRole('button', { name: 'A punto' }).click();
    await dialog.getByRole('button', { name: 'Tocino' }).click();
    await dialog.getByRole('button', { name: 'Queso' }).click();
    await dialog.getByRole('button', { name: 'Tocino' }).click(); // se arrepiente
    await dialog.getByRole('button', { name: 'Agregar: Bs 45.00' }).click();

    const order = page.getByRole('complementary', { name: 'Pedido' });
    await expect(order).toContainText('A punto, Queso');
    await order.getByRole('button', { name: /^cobrar$/i }).click();
    const payment = page.getByRole('dialog', { name: 'Nuevo pedido' });
    await payment.getByRole('radio', { name: /^local/i }).click();
    await payment.getByRole('radio', { name: /qr/i }).click();
    await payment.getByRole('button', { name: /^cobrar$/i }).click();
    await expect(page.getByRole('dialog', { name: 'Pedido creado' })).toContainText('#1');
    const { data } = await shop.api<{ data: { total: number }[] }>('GET', '/orders');
    expect(data[0].total).toBe(45);
  });

  test('dos helados dobles: uno doble chocolate y otro de chocolate y frutilla', async ({ page, shop }) => {
    const group = await shop.api<{ id: string }>('POST', '/option-groups', {
      name: 'Sabores', options: [{ name: 'Chocolate' }, { name: 'Frutilla' }, { name: 'Menta', isActive: false }],
    });
    await shop.api('PATCH', `/products/${shop.productId}`, { name: 'Helado doble', optionGroups: [{ groupId: group.id, required: true, choose: 2 }] });

    await enterAs(page, shop, 'cashier', '/pos');
    const dialog = page.getByRole('dialog', { name: 'Helado doble' });
    const choose = async (...flavors: string[]) => {
      await page.getByTestId('product-card').first().click();
      for (const f of flavors) await dialog.getByRole('button', { name: f, exact: false }).last().click();
      await dialog.getByRole('button', { name: /^Agregar/ }).click();
      await expect(dialog).toBeHidden();
    };
    await page.getByTestId('product-card').first().click();
    await expect(dialog.getByRole('button', { name: 'Chocolate' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Menta' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Completa no se cierra sola: se puede cambiar un sabor antes de agregarla.
    await page.getByTestId('product-card').first().click();
    await dialog.getByRole('button', { name: 'Frutilla' }).click();
    await expect(dialog.getByRole('button', { name: 'Falta elegir: Sabores' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Chocolate' }).click();
    await dialog.getByRole('button', { name: 'Quitar Frutilla' }).click();
    await dialog.getByRole('button', { name: 'Chocolate' }).last().click();
    await dialog.getByRole('button', { name: 'Agregar: Bs 40.00' }).click();
    await choose('Frutilla', 'Chocolate');
    const order = page.getByRole('complementary', { name: 'Pedido' });
    await expect(order).toContainText('Chocolate, Chocolate');
    await expect(order).toContainText('Chocolate, Frutilla');

    // El "+" del pedido también pregunta: otro sabor va en otra línea, y repetir es un toque.
    const plus = order.getByRole('button', { name: 'Agregar una unidad de Helado doble' });
    await plus.first().click();
    await dialog.getByRole('button', { name: 'Repetir: Chocolate, Chocolate' }).click();
    await expect(plus).toHaveCount(2);
    await plus.first().click();
    for (let i = 0; i < 2; i++) await dialog.getByRole('button', { name: 'Frutilla' }).last().click();
    await dialog.getByRole('button', { name: /^Agregar/ }).click();
    await expect(plus).toHaveCount(3);
    await expect(order).toContainText('4 productos');

    await order.getByRole('button', { name: /^cobrar$/i }).click();
    const payment = page.getByRole('dialog', { name: 'Nuevo pedido' });
    await payment.getByRole('radio', { name: /mesa|local/i }).first().click();
    await payment.getByRole('button', { name: 'Cobrar después' }).click();
    await expect(page.getByRole('dialog', { name: 'Pedido creado' })).toContainText('#1');

    await page.goto('/orders');
    const card = page.getByRole('article', { name: 'Pedido #1' });
    await expect(card).toContainText('Chocolate, Chocolate');
    await expect(card).toContainText('Chocolate, Frutilla');
  });
});

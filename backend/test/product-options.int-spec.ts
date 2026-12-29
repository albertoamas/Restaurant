import { Api, newOrder, ok, Shop } from './harness';

describe('Opciones de los productos (sabores)', () => {
  let api: Api;
  let shop: Shop;
  let groupId: string;
  let id: Record<string, string>;

  beforeAll(async () => { api = await Api.start(); });
  afterAll(async () => { await api.stop(); });

  beforeEach(async () => {
    shop = await api.createShop();
    const group = ok(await shop.owner('POST', '/option-groups', { name: 'Sabores', options: ['Chocolate', 'Frutilla', 'Granizado'].map((name) => ({ name })) }));
    groupId = group.id;
    id = Object.fromEntries(group.options.map((o: { name: string; id: string }) => [o.name, o.id]));
    ok(await shop.owner('PATCH', `/products/${shop.productId}`, { optionGroups: [{ groupId, required: true, choose: 2 }] }));
  });

  const items = (...lists: (string[] | undefined)[]) =>
    lists.map((names) => ({ productId: shop.productId, quantity: 1, ...(names ? { optionIds: names.map((n) => id[n]) } : {}) }));
  const sell = (...lists: (string[] | undefined)[]) =>
    shop.cashier('POST', '/orders', { ...newOrder(shop), items: items(...lists) });
  const lines = (order: { items: { options: string[]; quantity: number }[] }) => order.items.map((i) => [i.options.join('+'), i.quantity]);

  it('guarda los sabores de cada helado, en el orden de la lista', async () => {
    const order = ok(await sell(['Chocolate', 'Chocolate'], ['Granizado', 'Frutilla']));
    expect(order.total).toBe(80);
    expect(lines(ok(await shop.cashier('GET', `/orders/${order.id}`))).sort()).toEqual([['Chocolate+Chocolate', 1], ['Frutilla+Granizado', 1]]);
  });

  it('al sumar a un pedido, junta solo lo igual', async () => {
    const order = ok(await sell(['Chocolate', 'Chocolate']));
    const updated = ok(await shop.cashier('POST', `/orders/${order.id}/items`, { items: items(['Frutilla', 'Chocolate'], ['Chocolate', 'Chocolate']) }));
    expect(updated.total).toBe(120);
    expect(lines(ok(await shop.cashier('GET', `/orders/${order.id}`))).sort()).toEqual([['Chocolate+Chocolate', 2], ['Chocolate+Frutilla', 1]]);
  });

  it('una app sin actualizar vende sin mandar sabores', async () => {
    expect(lines(ok(await sell(undefined)))).toEqual([['', 1]]);
  });

  it('rechaza de menos, de más o de otra lista, sin crear el pedido', async () => {
    const other = ok(await shop.owner('POST', '/option-groups', { name: 'Salsas', options: [{ name: 'Mostaza' }] }));
    id.Mostaza = other.options[0].id;
    for (const picked of [[], ['Chocolate'], ['Chocolate', 'Chocolate', 'Chocolate'], ['Chocolate', 'Mostaza'], ['Chocolate', 'Frutilla', 'Mostaza']]) {
      expect((await sell(picked)).status).toBe(400);
    }
    expect(await api.db.order.count({ where: { tenantId: shop.tenantId } })).toBe(0);
  });

  it('acepta uno que se agotó con el pedido a medias, y cambiar la lista no toca los pedidos', async () => {
    const group = ok(await shop.cashier('GET', '/option-groups'))[0];
    const options = group.options.map((o: { name: string }) => ({ ...o, isActive: o.name !== 'Frutilla' }));
    ok(await shop.owner('PUT', `/option-groups/${groupId}`, { name: 'Sabores', options }));
    const order = ok(await sell(['Frutilla', 'Frutilla']));

    // Quitar Frutilla y renombrar Chocolate: la opción sigue siendo la misma.
    const saved = ok(await shop.owner('PUT', `/option-groups/${groupId}`, {
      name: 'Sabores del día', options: [{ name: 'Coco' }, { id: id.Chocolate, name: 'Chocolate amargo' }],
    }));
    expect(saved.options.map((o: { name: string }) => o.name)).toEqual(['Coco', 'Chocolate amargo']);
    expect(saved.options[1].id).toBe(id.Chocolate);
    expect((await sell(['Frutilla', 'Frutilla'])).status).toBe(400);
    expect(lines(ok(await shop.cashier('GET', `/orders/${order.id}`)))).toEqual([['Frutilla+Frutilla', 1]]);
  });

  describe('hamburguesa: salsas opcionales y extras con precio', () => {
    beforeEach(async () => {
      const make = async (name: string, options: object[]) => {
        const group = ok(await shop.owner('POST', '/option-groups', { name, options }));
        for (const o of group.options) id[o.name] = o.id;
        return group.id as string;
      };
      const sauces = await make('Salsas', [{ name: 'Mayonesa' }, { name: 'Mostaza' }, { name: 'Picante' }]);
      const extras = await make('Extras', [{ name: 'Queso', extraPrice: 5.5 }, { name: 'Tocino', extraPrice: 7 }]);
      ok(await shop.owner('PATCH', `/products/${shop.productId}`, {
        optionGroups: [{ groupId: sauces, required: false, choose: 2 }, { groupId: extras, required: false, choose: null }],
      }));
    });

    it('sin nada cuesta lo normal y los extras suman, también al cobrar', async () => {
      const body = { ...newOrder(shop), items: items([], ['Tocino', 'Mayonesa', 'Queso']) };
      // El total viejo, sin los extras, no pasa.
      expect((await shop.cashier('POST', '/orders', { ...body, payments: [{ method: 'QR', amount: 80 }] })).status).toBe(400);
      const order = ok(await shop.cashier('POST', '/orders', { ...body, payments: [{ method: 'QR', amount: 92.5 }] }));
      expect(order.total).toBe(92.5);
      expect(order.items.map((i: { options: string[]; unitPrice: number }) => [i.options.join('+'), i.unitPrice]).sort())
        .toEqual([['', 40], ['Mayonesa+Queso+Tocino', 52.5]]);
    });

    it('rechaza pasarse del tope o repetir', async () => {
      for (const picked of [['Mayonesa', 'Mostaza', 'Picante'], ['Mayonesa', 'Mayonesa'], ['Queso', 'Queso']]) {
        expect((await sell(picked)).status).toBe(400);
      }
    });

    it('si el extra cambia de precio, lo nuevo va en otra línea y lo ya pedido no cambia', async () => {
      const order = ok(await sell(['Queso']));
      const group = ok(await shop.owner('GET', '/option-groups')).find((g: { name: string }) => g.name === 'Extras');
      ok(await shop.owner('PUT', `/option-groups/${group.id}`, {
        name: 'Extras', options: group.options.map((o: { name: string }) => (o.name === 'Queso' ? { ...o, extraPrice: 8 } : o)),
      }));
      const updated = ok(await shop.cashier('POST', `/orders/${order.id}/items`, { items: items(['Queso']) }));
      expect(updated.total).toBe(93.5);
      expect(updated.items.map((i: { unitPrice: number }) => i.unitPrice).sort()).toEqual([45.5, 48]);
    });

    it('obligatorio pide cuántas, y el precio extra no puede ser negativo', async () => {
      expect((await shop.owner('PATCH', `/products/${shop.productId}`, { optionGroups: [{ groupId, required: true, choose: null }] })).status).toBe(400);
      expect((await shop.owner('POST', '/option-groups', { name: 'X', options: [{ name: 'Y', extraPrice: -1 }] })).status).toBe(400);
    });
  });

  it('borrar la lista deja vender el producto sin preguntar', async () => {
    expect((await shop.owner('DELETE', `/option-groups/${groupId}`)).status).toBe(204);
    expect(ok(await shop.owner('GET', `/products/${shop.productId}`)).optionGroups).toEqual([]);
    ok(await sell(undefined));
  });

  it('editar el producto sin mandar las listas no las pierde', async () => {
    ok(await shop.owner('PATCH', `/products/${shop.productId}`, { name: 'Helado doble' }));
    ok(await shop.owner('PATCH', `/products/${shop.productId}/toggle`));
    expect(ok(await shop.owner('GET', `/products/${shop.productId}`)).optionGroups).toEqual([{ groupId, required: true, choose: 2 }]);
  });

  it('nadie más las ve ni las toca, y el cajero no las cambia', async () => {
    const other = await api.createShop();
    const body = { name: 'Ajena', options: [{ name: 'X' }] };
    expect(ok(await other.owner('GET', '/option-groups'))).toEqual([]);
    expect((await other.owner('PUT', `/option-groups/${groupId}`, body)).status).toBe(404);
    expect((await other.owner('DELETE', `/option-groups/${groupId}`)).status).toBe(404);
    expect((await other.owner('PATCH', `/products/${other.productId}`, { optionGroups: [{ groupId, required: true, choose: 1 }] })).status).toBe(400);
    expect((await shop.cashier('POST', '/option-groups', body)).status).toBe(403);
    expect((await shop.cashier('PUT', `/option-groups/${groupId}`, body)).status).toBe(403);
    expect((await shop.cashier('DELETE', `/option-groups/${groupId}`)).status).toBe(403);
  });

  it('no acepta una lista vacía ni con nombres repetidos', async () => {
    expect((await shop.owner('POST', '/option-groups', { name: 'Vacía', options: [] })).status).toBe(400);
    expect((await shop.owner('POST', '/option-groups', { name: 'Sabores', options: [{ name: 'Coco' }, { name: 'coco ' }] })).status).toBe(400);
  });
});

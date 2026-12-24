import { Api, newOrder, ok, Shop } from './harness';

describe('Seguridad', () => {
  let api: Api;
  let mine: Shop;
  let other: Shop;

  beforeAll(async () => {
    api = await Api.start();
    [mine, other] = [await api.createShop(), await api.createShop()];
  });
  afterAll(() => api.stop());

  describe('un negocio no ve ni toca lo de otro', () => {
    let ids: Record<string, string>;

    beforeAll(async () => {
      const order    = ok(await mine.cashier('POST', '/orders', newOrder(mine)));
      const customer = ok(await mine.owner('POST', '/customers', { name: 'Ana Flores', phone: '70000001' }));
      ids = { order: order.id, customer: customer.id, product: mine.productId, branch: mine.branchId, user: mine.cashierId };
    });

    // El tercer valor va siempre: con menos argumentos que parámetros, jest toma el último por `done`.
    it.each<[string, (i: typeof ids) => string, unknown]>([
      ['GET',   (i) => `/orders/${i.order}`, undefined],
      ['PATCH', (i) => `/orders/${i.order}/status`, { status: 'CANCELLED' }],
      ['PATCH', (i) => `/orders/${i.order}`, { notes: 'x' }],
      ['POST',  (i) => `/orders/${i.order}/payments`, { payments: [{ method: 'QR', amount: 40 }] }],
      ['GET',   (i) => `/customers/${i.customer}`, undefined],
      ['PATCH', (i) => `/customers/${i.customer}`, { name: 'Robado' }],
      ['GET',   (i) => `/products/${i.product}`, undefined],
      ['PATCH', (i) => `/products/${i.product}`, { price: 1 }],
      ['DELETE', (i) => `/products/${i.product}`, undefined],
      ['PATCH', (i) => `/branches/${i.branch}`, { name: 'Robada' }],
      ['PATCH', (i) => `/auth/users/${i.user}/toggle`, undefined],
    ])('%s %# responde 404', async (method, path, body) => {
      expect((await other.owner(method, path(ids), body)).status).toBe(404);
    });

    it('las listas y reportes solo traen lo propio, aunque pida la sucursal ajena', async () => {
      for (const path of ['/orders', '/customers', '/products', '/branches', '/auth/users']) {
        const body = ok(await other.owner('GET', `${path}?branchId=${mine.branchId}`));
        const rows = (body.data ?? body) as { id: string }[];
        expect(rows.map((r) => r.id)).not.toEqual(expect.arrayContaining([expect.stringMatching(new RegExp(Object.values(ids).join('|')))]));
      }
      const today = ok(await other.owner('GET', `/reports/daily?branchId=${mine.branchId}`));
      expect(today.orderCount).toBe(0);
    });

    it('no puede vender un producto ajeno ni en una sucursal ajena', async () => {
      expect((await other.owner('POST', '/orders', { ...newOrder(other), items: [{ productId: mine.productId, quantity: 1 }] })).status).toBe(400);
      expect((await other.owner('POST', '/orders', { ...newOrder(other), branchId: mine.branchId })).status).toBeGreaterThanOrEqual(400);
    });
  });

  it.each([
    ['GET', '/reports/daily'], ['GET', '/reports/by-cashier'], ['GET', '/expenses'], ['POST', '/expenses'],
    ['GET', '/auth/users'], ['POST', '/auth/users'], ['POST', '/products'], ['POST', '/categories'],
    ['POST', '/branches'], ['PATCH', '/tenants/settings'], ['GET', '/cash-sessions/history'],
    ['POST', '/orders/reset-sequence'],
  ])('la cajera no entra a %s %s', async (method, path) => {
    expect((await mine.cashier(method, path, method === 'GET' ? undefined : {})).status).toBe(403);
  });

  it('/admin rechaza sin clave, con clave mala y con la sesión de un dueño', async () => {
    expect((await api.request('GET', '/admin/tenants')).status).toBe(401);
    expect((await api.request('GET', '/admin/tenants', undefined, { 'x-admin-key': 'admin-solo-para-pruebaS' })).status).toBe(401);
    expect((await mine.owner('GET', '/admin/tenants')).status).toBe(401);
    expect((await api.admin('GET', '/tenants')).status).toBe(200);
  });

  it('sin sesión no se entra a nada', async () => {
    for (const path of ['/orders', '/products', '/reports/daily', '/auth/me']) {
      const reply = await api.request('GET', path);
      expect(reply).toMatchObject({ status: 401, body: { message: 'Tu sesión venció. Vuelve a entrar.' } });
    }
  });

  it('desactivar a la cajera la deja fuera al instante', async () => {
    const shop = await api.createShop();
    expect((await shop.cashier('GET', '/auth/me')).status).toBe(200);
    ok(await shop.owner('PATCH', `/auth/users/${shop.cashierId}/toggle`));
    expect((await shop.cashier('GET', '/auth/me')).status).toBe(401);
  });

  it('un módulo que el plan no incluye responde 403', async () => {
    const basic = await api.createShop('BASICO');
    expect((await basic.owner('GET', '/raffles')).status).toBe(403);
  });

  it('el login se corta en el intento 11 para esa IP, sin afectar a las demás', async () => {
    const attempt = (ip: string) => api.request('POST', '/auth/login', { email: 'nadie@test.com', password: 'incorrecta' }, { 'x-forwarded-for': ip });
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await attempt('200.0.0.1')).status);
    expect(statuses).toEqual([...Array(10).fill(401), 429]);
    expect((await attempt('200.0.0.2')).status).toBe(401);
  });

  it('los errores de validación llegan en español', async () => {
    const reply = await mine.cashier('POST', '/orders', { ...newOrder(mine), items: [{ productId: mine.productId, quantity: 0 }] });
    expect(reply).toMatchObject({ status: 400, body: { message: ['La cantidad: el mínimo es 1'] } });
  });
});

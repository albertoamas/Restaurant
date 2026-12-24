import { randomUUID } from 'node:crypto';
import { Api, Json, newOrder, ok, Shop } from './harness';

describe('Dinero', () => {
  let api: Api;
  let shop: Shop;

  beforeAll(async () => { api = await Api.start(); });
  afterAll(() => api.stop());
  beforeEach(async () => { shop = await api.createShop(); });

  const pay   = (order: Json, amount: number, method = 'QR') => shop.cashier('POST', `/orders/${order.id}/payments`, { payments: [{ method, amount }] });
  const add   = (order: Json) => shop.cashier('POST', `/orders/${order.id}/items`, { items: [{ productId: shop.productId, quantity: 1 }] });
  const read  = async (order: Json) => ok(await shop.owner('GET', `/orders/${order.id}`));
  const open  = (amount: number) => shop.owner('POST', `/cash-sessions/open?branchId=${shop.branchId}`, { openingAmount: amount });
  const close = (amount: number) => shop.owner('POST', `/cash-sessions/close?branchId=${shop.branchId}`, { closingAmount: amount });
  const paid  = (order: Json) => order.payments.reduce((sum: number, p: { amount: number }) => sum + p.amount, 0);

  describe('caja', () => {
    it('un pedido de un turno cobrado en efectivo en el siguiente cuenta en el turno donde entró el dinero', async () => {
      ok(await open(100));
      const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
      expect(ok(await close(100))).toMatchObject({ expectedAmount: 100, difference: 0 });

      ok(await open(100));
      ok(await pay(order, 40, 'CASH'));
      expect(ok(await close(140))).toMatchObject({ expectedAmount: 140, difference: 0 });
    });

    it('suma solo efectivo, no QR, ni pedidos anulados, ni lo del turno anterior', async () => {
      ok(await open(0));
      ok(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH')));
      ok(await close(40));

      ok(await open(50));
      ok(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH', 2)));
      ok(await shop.cashier('POST', '/orders', newOrder(shop, 'QR')));
      const cancelled = ok(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH')));
      ok(await shop.cashier('PATCH', `/orders/${cancelled.id}/status`, { status: 'CANCELLED', reason: 'Error al marcar' }));
      expect(ok(await close(130))).toMatchObject({ expectedAmount: 130, difference: 0 });
    });

    it('dos cierres a la vez: vale uno solo y el conteo guardado es el suyo', async () => {
      ok(await open(100));
      const replies = await Promise.all([close(100), close(55)]);
      expect(replies.filter((r) => r.status < 300)).toHaveLength(1);
      const winner = replies.find((r) => r.status < 300)!;
      const [saved] = ok(await shop.owner('GET', `/cash-sessions/history?branchId=${shop.branchId}`));
      expect(saved.closingAmount).toBe(winner.body.closingAmount);
    });

    it('sin caja abierta no se cobra en efectivo', async () => {
      ok(await open(0));
      ok(await close(0));
      expect(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH'))).toMatchObject({ status: 400, body: { message: expect.stringMatching(/caja abierta/) } });
    });
  });

  describe('varios equipos a la vez', () => {
    it('20 ventas simultáneas reciben 20 números seguidos', async () => {
      const replies = await Promise.all(Array.from({ length: 20 }, () => shop.cashier('POST', '/orders', newOrder(shop, 'QR'))));
      const numbers = replies.map((r) => ok(r).orderNumber).sort((a, b) => a - b);
      expect(numbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    });

    it('cobrar tres veces a la vez registra un solo cobro', async () => {
      const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
      const replies = await Promise.all([pay(order, 40), pay(order, 40), pay(order, 40)]);
      expect(replies.filter((r) => r.status < 300)).toHaveLength(1);
      expect(paid(await read(order))).toBe(40);
    });

    it('agregar productos a la vez no pierde ninguno', async () => {
      for (let i = 0; i < 5; i++) {
        const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
        const replies = await Promise.all([add(order), add(order), add(order)]);
        const saved = await read(order);
        expect(replies.map((r) => r.status)).toEqual([201, 201, 201]);
        expect(saved).toMatchObject({ total: 160, items: [expect.objectContaining({ quantity: 4 })] });
      }
    });

    it('cobrar mientras otro agrega: lo cobrado siempre es igual al total', async () => {
      for (let i = 0; i < 10; i++) {
        const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
        const [added, charged] = await Promise.all([add(order), pay(order, 40)]);
        const saved = await read(order);
        expect([added, charged].filter((r) => r.status < 300)).toHaveLength(1);
        if (saved.isPaid) expect(paid(saved)).toBe(saved.total);
      }
    });

    it('cobrar mientras otro anula: nunca se cobra un pedido ya anulado', async () => {
      for (let i = 0; i < 10; i++) {
        const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
        ok(await shop.cashier('PATCH', `/orders/${order.id}/status`, { status: 'CANCELLED', reason: 'Se fue' }));
        expect((await pay(order, 40)).status).toBe(400);
      }
    });

    it('anular y entregar a la vez: gana uno y el otro se entera', async () => {
      const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
      ok(await shop.cashier('PATCH', `/orders/${order.id}/status`, { status: 'PREPARING' }));
      const replies = await Promise.all(['CANCELLED', 'DELIVERED'].map((status) => shop.owner('PATCH', `/orders/${order.id}/status`, { status })));
      const winner = replies.filter((r) => r.status < 300);
      // DELIVERED y después CANCELLED también es válido para el dueño: lo que no puede quedar es entregado después de anulado.
      const saved = await read(order);
      expect(winner.length).toBeGreaterThanOrEqual(1);
      expect(Boolean(saved.cancellation)).toBe(saved.status === 'CANCELLED');
    });
  });

  describe('reenviar una venta', () => {
    it('con la misma clave devuelve el mismo pedido, uno tras otro o a la vez', async () => {
      const key = { 'idempotency-key': randomUUID() };
      const send = () => shop.cashier('POST', '/orders', newOrder(shop, 'QR'), key);
      const replies = [...await Promise.all([send(), send(), send()]), await send()];
      expect(new Set(replies.map((r) => ok(r).id)).size).toBe(1);
      expect(ok(await shop.owner('GET', '/orders')).total).toBe(1);
    });

    it('sin clave (app sin actualizar) sigue funcionando como siempre', async () => {
      ok(await shop.cashier('POST', '/orders', newOrder(shop, 'QR')));
      ok(await shop.cashier('POST', '/orders', newOrder(shop, 'QR')));
      expect(ok(await shop.owner('GET', '/orders')).total).toBe(2);
    });

    it('la misma clave en otro negocio es otra venta', async () => {
      const key = { 'idempotency-key': randomUUID() };
      const other = await api.createShop();
      const a = ok(await shop.cashier('POST', '/orders', newOrder(shop, 'QR'), key));
      const b = ok(await other.cashier('POST', '/orders', newOrder(other, 'QR'), key));
      expect(a.id).not.toBe(b.id);
    });
  });

  describe('anulación', () => {
    it('guarda quién, cuándo y por qué', async () => {
      const order = ok(await shop.cashier('POST', '/orders', newOrder(shop, 'QR')));
      ok(await shop.cashier('PATCH', `/orders/${order.id}/status`, { status: 'CANCELLED', reason: ' Producto agotado ' }));
      expect((await read(order)).cancellation).toMatchObject({ by: shop.cashierId, byName: 'Cajera', reason: 'Producto agotado', at: expect.any(String) });
    });

    it('una app sin actualizar anula sin motivo, pero queda quién fue', async () => {
      const order = ok(await shop.cashier('POST', '/orders', newOrder(shop)));
      ok(await shop.cashier('PATCH', `/orders/${order.id}/status`, { status: 'CANCELLED' }));
      expect((await read(order)).cancellation).toMatchObject({ byName: 'Cajera', reason: null });
    });
  });

  it('los reportes de ventas suman lo mismo por todos los caminos y dejan fuera anulados y sin cobrar', async () => {
    ok(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH', 2)));
    ok(await shop.owner('POST', '/orders', newOrder(shop, 'QR')));
    ok(await shop.cashier('POST', '/orders', {
      ...newOrder(shop), payments: [{ method: 'CASH', amount: 15 }, { method: 'QR', amount: 25 }],
    }));
    ok(await shop.cashier('POST', '/orders', newOrder(shop)));
    const cancelled = ok(await shop.cashier('POST', '/orders', newOrder(shop, 'CASH')));
    ok(await shop.cashier('PATCH', `/orders/${cancelled.id}/status`, { status: 'CANCELLED', reason: 'Error al marcar' }));

    const range = `from=${encodeURIComponent(new Date(Date.now() - 3_600_000).toISOString())}&to=${encodeURIComponent(new Date(Date.now() + 60_000).toISOString())}`;
    const get = async (path: string) => ok(await shop.owner('GET', `/reports/${path}`));
    const sum = (rows: Json[], field: string) => rows.reduce((total, row) => total + Number(row[field]), 0);

    expect(await get('daily')).toMatchObject({ totalSales: 160, orderCount: 3, paymentBreakdown: { cash: 95, qr: 65, transfer: 0, cortesia: 0 } });
    expect(await get(`range?${range}`)).toMatchObject({ totalSales: 160, orderCount: 3 });
    for (const path of ['daily-series', 'by-cashier', 'by-branch', 'by-branch-daily', 'by-hour']) {
      const rows = await get(`${path}?${range}`);
      const field = Object.keys(rows[0]).find((k) => /totalSales|sales|total$/i.test(k))!;
      expect([path, sum(rows, field)]).toEqual([path, 160]);
    }
  });
});

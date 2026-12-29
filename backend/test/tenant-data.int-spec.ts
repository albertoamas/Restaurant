import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Api, newOrder, ok, Shop } from './harness';

/** Lo que reiniciar borra. Todo lo demás con dueño se conserva. */
const OPERATION = [
  'orders', 'order_items', 'order_payments', 'cash_sessions', 'expenses', 'expense_items', 'branch_order_sequences',
  'raffles', 'raffle_prizes', 'raffle_tickets', 'raffle_winners', 'raffle_categories', 'raffle_order_spending',
  'customer_raffle_spending',
];
/** Tablas sin tenant_id: de qué fila cuelgan. */
const PARENT: Record<string, [string, string]> = {
  order_items: ['orders', 'order_id'], expense_items: ['expenses', 'expense_id'], raffle_prizes: ['raffles', 'raffle_id'],
};
const NO_OWNER = ['plans', '_prisma_migrations', 'deleted_tenant_payments'];
const UPLOADS = join(process.cwd(), 'uploads');

type Snapshot = Record<string, { rows: number; hash: string | null }>;

describe('Reiniciar y eliminar un negocio', () => {
  let api: Api;
  let target: Shop;
  let others: Shop[];
  let tables: string[];
  const folders: string[] = [];
  const loose: string[] = [];
  let seq = 0;

  const nameOf = async (shop: Shop) => (await api.db.tenant.findUniqueOrThrow({ where: { id: shop.tenantId } })).name;
  const reset = async (shop: Shop, customers = false) =>
    api.admin('POST', `/tenants/${shop.tenantId}/reset`, { confirmName: await nameOf(shop), customers });
  const suspend = async (shop: Shop) => ok(await api.admin('PATCH', `/tenants/${shop.tenantId}/toggle`));
  const remove = async (shop: Shop) => api.admin('POST', `/tenants/${shop.tenantId}/delete`, { confirmName: await nameOf(shop) });

  /** Huella de cada tabla, fila por fila: la de un negocio, o la de TODOS los demás. */
  async function snapshot(tenantId: string, whose: 'own' | 'others'): Promise<Snapshot> {
    const out: Snapshot = {};
    const op = whose === 'own' ? '=' : '<>';
    for (const table of tables) {
      const where = table === 'tenants' ? `x.id ${op} $1`
        : PARENT[table] ? `EXISTS (SELECT 1 FROM ${PARENT[table][0]} p WHERE p.id = x.${PARENT[table][1]} AND p.tenant_id ${op} $1)`
          : `x.tenant_id ${op} $1`;
      [out[table]] = await api.db.$queryRawUnsafe<{ rows: number; hash: string | null }[]>(
        `SELECT count(*)::int AS rows, md5(string_agg(x::text, '|' ORDER BY x::text)) AS hash FROM ${table} x WHERE ${where}`, tenantId,
      );
    }
    return out;
  }

  /** Un negocio con al menos una fila en cada tabla y una foto propia y otra suelta, de las antiguas. */
  async function fullShop(): Promise<Shop> {
    const shop = await api.createShop();
    const { tenantId, branchId, productId } = shop;
    const customer = ok(await shop.owner('POST', '/customers', { name: 'Ana Flores', phone: `7000${1000 + seq}` }));
    const session = ok(await shop.owner('POST', `/cash-sessions/open?branchId=${branchId}`, { openingAmount: 100 }));
    const order = ok(await shop.owner('POST', '/orders', { ...newOrder(shop, 'CASH'), customerId: customer.id }));
    ok(await shop.owner('POST', '/orders', newOrder(shop)));

    const { db } = api;
    const { categoryId } = await db.product.findUniqueOrThrow({ where: { id: productId } });
    const expenseCategory = await db.expenseCategory.create({ data: { tenantId, name: 'Insumos' } });
    const concept = await db.expenseConcept.create({ data: { tenantId, categoryId: expenseCategory.id, name: 'Papa' } });
    await db.expense.create({
      data: {
        tenantId, branchId, category: 'OTHER', amount: 10, createdBy: shop.cashierId, cashSessionId: session.id,
        items: { create: { name: 'Papa', unitPrice: 10, totalPrice: 10, categoryId: expenseCategory.id, conceptId: concept.id } },
      },
    });
    await db.optionGroup.create({
      data: { tenantId, name: 'Sabores', options: { create: { tenantId, name: 'Chocolate' } }, products: { create: { tenantId, productId, choose: 2, required: true } } },
    });
    const raffle = await db.raffle.create({
      data: {
        tenantId, name: 'Navidad', productId, prizes: { create: { position: 1, prizeDescription: 'Pollo' } },
        categories: { create: { tenantId, categoryId } },
        customerSpendings: { create: { tenantId, customerId: customer.id, totalSpent: 40 } },
        orderSpendings: { create: { tenantId, customerId: customer.id, orderId: order.id, amount: 40 } },
      },
    });
    const ticket = await db.raffleTicket.create({
      data: { tenantId, raffleId: raffle.id, customerId: customer.id, ticketNumber: 1, orderId: order.id },
    });
    await db.raffleWinner.create({ data: { tenantId, raffleId: raffle.id, customerId: customer.id, ticketId: ticket.id, position: 1 } });

    ok(await api.admin('PUT', `/tenants/${tenantId}/billing`, {
      contactName: 'Ana', whatsapp: '71234567', customAmountBs: null, dueDay: 29, startYear: 2026, startMonth: 11,
    }));
    ok(await api.admin('POST', `/tenants/${tenantId}/payments`, { periodYear: 2026, periodMonth: 11, amountBs: 220, note: 'QR de Ana' }));
    ok(await api.admin('POST', `/tenants/${tenantId}/billing-messages`, { type: 'RECORDATORIO' }));

    const folder = join(UPLOADS, tenantId);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'foto.webp'), 'x');
    const old = `prueba-${randomUUID()}.webp`;
    writeFileSync(join(UPLOADS, old), 'x');
    folders.push(folder);
    loose.push(join(UPLOADS, old));
    await db.product.update({ where: { id: productId }, data: { imageUrl: `/uploads/${tenantId}/foto.webp` } });
    await db.product.create({ data: { tenantId, categoryId, name: 'Foto antigua', price: 5, imageUrl: `/uploads/${old}` } });
    seq++;
    return shop;
  }

  const photos = (shop: Shop) => readdirSync(join(UPLOADS, shop.tenantId));
  const looseOf = (shop: Shop) => loose[folders.indexOf(join(UPLOADS, shop.tenantId))];

  beforeAll(async () => {
    api = await Api.start();
    const all = await api.db.$queryRaw<{ name: string }[]>`
      SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`;
    tables = all.map((t) => t.name).filter((t) => !NO_OWNER.includes(t));
  });
  beforeEach(async () => {
    target = await fullShop();
    others = [await fullShop(), await fullShop()];
  });
  afterAll(async () => {
    folders.forEach((f) => rmSync(f, { recursive: true, force: true }));
    loose.forEach((f) => rmSync(f, { force: true }));
    await api.stop();
  });

  it('la prueba cubre todas las tablas: una nueva sin datos aquí la hace fallar', async () => {
    const own = await snapshot(target.tenantId, 'own');
    expect(Object.entries(own).filter(([, t]) => t.rows === 0)).toEqual([]);
    expect(tables.length).toBeGreaterThan(20);
  });

  it.each([[false], [true]])('reiniciar borra solo la operación (clientes: %s) y no toca a nadie más', async (customers) => {
    const [mine, theirs] = [await snapshot(target.tenantId, 'own'), await snapshot(target.tenantId, 'others')];
    expect((await reset(target, customers)).status).toBe(204);

    const erased = [...OPERATION, ...(customers ? ['customers'] : [])];
    const after = await snapshot(target.tenantId, 'own');
    for (const table of tables) {
      expect([table, after[table]]).toEqual([table, erased.includes(table) ? { rows: 0, hash: null } : mine[table]]);
    }
    expect(await snapshot(target.tenantId, 'others')).toEqual(theirs);
    for (const shop of [target, ...others]) {
      expect(photos(shop)).toEqual(['foto.webp']);
      expect(existsSync(looseOf(shop))).toBe(true);
    }
  });

  it('después de reiniciar se vende desde el número 1, con la misma sesión', async () => {
    ok(await reset(target));
    ok(await target.owner('POST', `/cash-sessions/open?branchId=${target.branchId}`, { openingAmount: 0 }));
    expect(ok(await target.cashier('POST', '/orders', newOrder(target, 'CASH'))).orderNumber).toBe(1);
    expect(ok(await others[0].cashier('POST', '/orders', newOrder(others[0], 'CASH'))).orderNumber).toBe(3);
  });

  it('eliminar borra todo lo suyo, conserva la mensualidad sin datos personales y no toca a nadie más', async () => {
    const theirs = await snapshot(target.tenantId, 'others');
    const name = await nameOf(target);
    await suspend(target);
    expect(ok(await remove(target))).toEqual({ photosDeleted: true });

    for (const [table, { rows }] of Object.entries(await snapshot(target.tenantId, 'own'))) expect([table, rows]).toEqual([table, 0]);
    expect(await snapshot(target.tenantId, 'others')).toEqual(theirs);
    expect(existsSync(join(UPLOADS, target.tenantId))).toBe(false);
    expect(existsSync(looseOf(target))).toBe(false);
    for (const shop of others) {
      expect(photos(shop)).toEqual(['foto.webp']);
      expect(existsSync(looseOf(shop))).toBe(true);
      expect((await shop.cashier('POST', '/orders', newOrder(shop, 'QR'))).status).toBe(201);
    }

    const kept = ok(await api.admin('GET', '/deleted-tenants')).find((d: { tenantName: string }) => d.tenantName === name);
    expect(kept).toMatchObject({ totalBs: 220, payments: [{ periodYear: 2026, periodMonth: 11, amountBs: 220 }] });
    expect(JSON.stringify(kept)).not.toMatch(/Ana|7123|@/);
    expect((await target.owner('GET', '/auth/me')).status).toBe(401);
  });

  it('un correo de un negocio eliminado queda libre para otro', async () => {
    const { email } = ok(await target.owner('GET', '/auth/me'));
    await suspend(target);
    ok(await remove(target));
    expect((await api.admin('POST', '/tenants', { businessName: 'Nuevo', ownerName: 'Dueño', email, password: 'clave-de-prueba' })).status).toBe(201);
  });

  describe('no borra nada si', () => {
    let before: Snapshot;
    beforeEach(async () => { before = await snapshot(target.tenantId, 'own'); });
    afterEach(async () => { expect(await snapshot(target.tenantId, 'own')).toEqual(before); });

    it('el nombre no coincide', async () => {
      const body = { confirmName: await nameOf(others[0]) };
      expect((await api.admin('POST', `/tenants/${target.tenantId}/reset`, { ...body, customers: true })).status).toBe(400);
      expect((await api.admin('POST', `/tenants/${target.tenantId}/delete`, body)).status).toBe(400);
    });

    it('se quiere eliminar un negocio activo', async () => {
      expect((await remove(target)).status).toBe(409);
    });

    it('lo pide el dueño y no el admin', async () => {
      const body = { confirmName: await nameOf(target), customers: true };
      expect((await target.owner('POST', `/admin/tenants/${target.tenantId}/reset`, body)).status).toBe(401);
      expect((await target.owner('POST', `/admin/tenants/${target.tenantId}/delete`, { confirmName: body.confirmName })).status).toBe(401);
    });

    it('una fila de otro negocio está enlazada a la suya', async () => {
      const mine = await api.db.product.findUniqueOrThrow({ where: { id: target.productId } });
      const foreign = await api.db.product.create({ data: { tenantId: others[0].tenantId, categoryId: mine.categoryId, name: 'Enlazado', price: 1 } });
      expect((await reset(target)).status).toBe(409);
      expect(await api.db.product.count({ where: { id: foreign.id } })).toBe(1);
      await api.db.product.delete({ where: { id: foreign.id } });
    });
  });

  it('si algo falla a la mitad, no se borra nada', async () => {
    await suspend(target);
    const before = await snapshot(target.tenantId, 'own');
    await api.db.$executeRawUnsafe(`CREATE FUNCTION falla() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'falla'; END $$`);
    await api.db.$executeRawUnsafe('CREATE TRIGGER falla BEFORE DELETE ON branch_order_sequences FOR EACH ROW EXECUTE FUNCTION falla()');
    try {
      expect((await remove(target)).status).toBe(500);
    } finally {
      await api.db.$executeRawUnsafe('DROP FUNCTION falla CASCADE');
    }
    expect(await snapshot(target.tenantId, 'own')).toEqual(before);
    expect(photos(target)).toEqual(['foto.webp']);
    const name = await nameOf(target);
    expect(ok(await api.admin('GET', '/deleted-tenants')).some((d: { tenantName: string }) => d.tenantName === name)).toBe(false);
  });

  it('una foto que otro negocio también usa no se borra', async () => {
    await api.db.product.updateMany({ where: { id: others[0].productId }, data: { imageUrl: `/uploads/${target.tenantId}/foto.webp` } });
    writeFileSync(join(UPLOADS, target.tenantId, 'otra.webp'), 'x');
    await suspend(target);
    ok(await remove(target));
    expect(photos(target)).toEqual(['foto.webp']);
  });

  it.each([1, 2, 3, 4])('las ventas que entran durante el reinicio quedan enteras o no quedan (vuelta %i)', async () => {
    const sales = Array.from({ length: 12 }, () => target.cashier('POST', '/orders', newOrder(target, 'CASH')));
    const elsewhere = Array.from({ length: 6 }, () => others[0].cashier('POST', '/orders', newOrder(others[0], 'CASH')));
    const wiped = await reset(target);
    expect(wiped.status).toBe(204);
    // Las que llegan después ya no encuentran la caja abierta: se rechazan con el motivo.
    for (const r of await Promise.all(sales)) if (r.status !== 201) expect([r.status, r.body.message]).toEqual([400, expect.stringMatching(/caja/i)]);
    expect((await Promise.all(elsewhere)).map((r) => r.status)).toEqual(Array(6).fill(201));

    const left = await api.db.order.findMany({ where: { tenantId: target.tenantId }, include: { items: true, payments: true } });
    for (const o of left) expect([o.items.length, o.payments.length]).toEqual([1, 1]);
    // Numerados desde 1 y sin repetir: nadie conserva un número de antes del reinicio.
    expect(left.map((o) => o.orderNumber).sort((a, b) => a - b)).toEqual(left.map((_, i) => i + 1));
    expect(await api.db.order.count({ where: { tenantId: others[0].tenantId } })).toBe(8);
  });

  it('la ficha del dueño cambia nombre, correo y el WhatsApp de Cobros; sin cobros configurados no crea deuda', async () => {
    const { id } = ok(await target.owner('GET', '/auth/me'));
    const email = `ficha-${Date.now()}@test.com`;
    expect(ok(await api.admin('PATCH', `/users/${id}`, { name: 'Ana Rojas', email, whatsapp: '7765 4321' })))
      .toEqual({ name: 'Ana Rojas', email, whatsapp: '59177654321' });
    expect((await api.db.tenantBilling.findUniqueOrThrow({ where: { tenantId: target.tenantId } })))
      .toMatchObject({ whatsapp: '59177654321', dueDay: 29, startMonth: 11 });

    const plain = await api.createShop();
    const owner = ok(await plain.owner('GET', '/auth/me'));
    expect((await api.admin('PATCH', `/users/${owner.id}`, { name: 'Otro', email: owner.email, whatsapp: '77654321' })).status).toBe(409);
    expect(ok(await api.admin('PATCH', `/users/${owner.id}`, { name: 'Otro', email: owner.email }))).toMatchObject({ name: 'Otro', whatsapp: null });
    expect(await api.db.tenantBilling.count({ where: { tenantId: plain.tenantId } })).toBe(0);
  });
});

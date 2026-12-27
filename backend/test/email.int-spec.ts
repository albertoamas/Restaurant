import { Api, ok, Shop } from './harness';

const PASSWORD = 'clave-de-prueba';

describe('Correos', () => {
  let api: Api;
  let mine: Shop;
  let other: Shop;
  let n = 0;
  const nuevo = () => `nuevo-${Date.now()}-${n++}@test.com`;
  const emailOf = async (shop: Shop) => ok(await shop.owner('GET', '/auth/me')).email as string;
  const enter = async (email: string, password = PASSWORD) => (await api.request('POST', '/auth/login', { email, password })).status;

  beforeAll(async () => { api = await Api.start(); });
  beforeEach(async () => { [mine, other] = [await api.createShop(), await api.createShop()]; });
  afterAll(() => api.stop());

  it('el dueño cambia el suyo: entra con el nuevo, no con el anterior, y su sesión sigue', async () => {
    const before = await emailOf(mine);
    const email = nuevo();
    ok(await mine.owner('PATCH', '/auth/me/email', { email: ` ${email.toUpperCase()} `, currentPassword: PASSWORD }));
    expect(await emailOf(mine)).toBe(email);
    expect(await enter(email)).toBe(201);
    expect(await enter(before)).toBe(401);
  });

  it('sin la contraseña correcta no cambia', async () => {
    const before = await emailOf(mine);
    expect((await mine.owner('PATCH', '/auth/me/email', { email: nuevo(), currentPassword: 'otra-clave' })).status).toBe(400);
    expect(await emailOf(mine)).toBe(before);
  });

  it('el cajero no puede cambiar el suyo', async () => {
    expect((await mine.cashier('PATCH', '/auth/me/email', { email: nuevo(), currentPassword: PASSWORD })).status).toBe(403);
  });

  it('el admin cambia el del dueño, no el de un cajero, y nadie más entra a esa ruta', async () => {
    const { id } = ok(await mine.owner('GET', '/auth/me'));
    const email = nuevo();
    expect((await mine.owner('PATCH', `/admin/users/${id}`, { name: 'Ana', email })).status).toBe(401);
    expect(ok(await api.admin('PATCH', `/users/${id}`, { name: 'Ana', email }))).toMatchObject({ email });
    expect(await enter(email)).toBe(201);
    expect((await api.admin('PATCH', `/users/${mine.cashierId}`, { name: 'Ana', email: nuevo() })).status).toBe(403);
  });

  it('un correo de otro negocio no se puede usar en ninguna parte, tampoco con mayúsculas', async () => {
    const taken = (await emailOf(other)).toUpperCase();
    const { id } = ok(await mine.owner('GET', '/auth/me'));
    const replies = [
      await mine.owner('PATCH', '/auth/me/email', { email: taken, currentPassword: PASSWORD }),
      await api.admin('PATCH', `/users/${id}`, { name: 'Ana', email: taken }),
      await mine.owner('POST', '/auth/users', { name: 'Otra', email: taken, password: PASSWORD, branchId: mine.branchId }),
      await mine.owner('PATCH', `/auth/users/${mine.cashierId}`, { email: taken }),
      await api.admin('POST', '/tenants', { businessName: 'Copia', ownerName: 'Dueño', email: taken, password: PASSWORD }),
    ];
    expect(replies.map((r) => r.status)).toEqual([409, 409, 409, 409, 409]);
  });

  it('el guion bajo es una letra, no un comodín', async () => {
    const [a, b] = [`ana_b-${n}${Date.now()}@test.com`, `anaxb-${n}${Date.now()}@test.com`];
    ok(await mine.owner('PATCH', `/auth/users/${mine.cashierId}`, { email: b }));
    expect(await enter(a.replace(/-.*/, b.slice(b.indexOf('-'))))).toBe(401);
  });

  describe('cuentas de antes con el mismo correo en dos negocios', () => {
    const run = Date.now();
    const email = () => `Repetida-${run}-${n}@Test.com`;

    beforeEach(async () => {
      n++;
      await api.db.user.update({ where: { id: mine.cashierId }, data: { email: email() } });
      await api.db.user.update({ where: { id: other.cashierId }, data: { email: email() } });
      ok(await other.owner('PATCH', `/auth/users/${other.cashierId}/password`, { newPassword: 'clave-del-otro' }));
    });

    it('cada una entra a su negocio con su contraseña', async () => {
      const tenant = async (password: string) =>
        ok(await api.request('POST', '/auth/login', { email: email().toLowerCase(), password })).user.tenantId;
      expect(await tenant(PASSWORD)).toBe(mine.tenantId);
      expect(await tenant('clave-del-otro')).toBe(other.tenantId);
      expect(await enter(email(), 'ninguna-de-las-dos')).toBe(401);
    });

    it('se les puede corregir el nombre sin tocar el correo', async () => {
      const saved = ok(await mine.owner('PATCH', `/auth/users/${mine.cashierId}`, { name: 'Ana Rojas', email: email() }));
      expect(saved).toMatchObject({ name: 'Ana Rojas', email: email() });
    });
  });
});

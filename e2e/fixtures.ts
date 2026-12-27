import { randomInt, randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import { ADMIN_SECRET, API_URL } from './env';

export { expect };

const PASSWORD = 'clave-de-prueba';

/** El límite de ingresos es por IP: cada llamada de preparación sale de otra. */
export const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

async function call<T = { id: string }>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(API_URL + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-forwarded-for': randomIp(), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

export interface Shop {
  branchId: string;
  owner:   { email: string; password: string; token: string };
  cashier: { email: string; password: string; token: string };
  /** Llamada a la API como el dueño, para preparar datos o comprobar lo guardado. */
  api: <T = { id: string }>(method: string, path: string, body?: unknown) => Promise<T>;
  /** Producto único: "Silpancho", Bs 40. */
  productId: string;
}

async function createShop(): Promise<Shop> {
  const id = randomUUID().slice(0, 8);
  const admin = { 'x-admin-key': ADMIN_SECRET };
  const login = async (email: string) =>
    ({ email, password: PASSWORD, token: (await call<{ accessToken: string }>('POST', '/auth/login', { email, password: PASSWORD })).accessToken });

  const { tenantId } = await call<{ tenantId: string }>('POST', '/admin/tenants', {
    businessName: `Negocio ${id}`, ownerName: 'Dueño', email: `owner-${id}@test.com`, password: PASSWORD,
  }, admin);
  await call('PATCH', `/admin/tenants/${tenantId}/plan`, { plan: 'PRO' }, admin);

  const owner = await login(`owner-${id}@test.com`);
  const api: Shop['api'] = (method, path, body) => call(method, path, body, { authorization: `Bearer ${owner.token}` });

  const [{ id: branchId }] = await api<{ id: string }[]>('GET', '/branches');
  await api('POST', '/auth/users', { name: 'Cajera', email: `cajera-${id}@test.com`, password: PASSWORD, branchId });
  const category = await api('POST', '/categories', { name: 'Platos' });
  const product  = await api('POST', '/products', { categoryId: category.id, name: 'Silpancho', price: 40 });

  return { branchId, owner, cashier: await login(`cajera-${id}@test.com`), api, productId: product.id };
}

/** Entra con la sesión iniciada y la sucursal elegida; el ingreso tiene sus propias pruebas. */
export async function enterAs(page: Page, shop: Shop, who: 'owner' | 'cashier', path: string): Promise<void> {
  await page.addInitScript(([token, branchId]) => {
    localStorage.setItem('pos_token', token);
    localStorage.setItem('pos_branch', branchId);
  }, [shop[who].token, shop.branchId]);
  await page.goto(path);
}

/** Vender: agrega un Silpancho y abre la ventana de cobro con "Local" elegido. */
export async function startSale(page: Page) {
  await page.getByTestId('product-card').first().click();
  await page.getByRole('button', { name: /^cobrar$/i }).first().click();
  const payment = page.getByRole('dialog');
  await payment.getByRole('radiogroup', { name: 'Tipo de pedido' }).getByRole('radio', { name: /^local/i }).click();
  return payment;
}

/** `shop`: un negocio nuevo por prueba. */
export const test = base.extend<{ shop: Shop }>({
  // eslint-disable-next-line no-empty-pattern
  shop: async ({}, use) => { await use(await createShop()); },
});

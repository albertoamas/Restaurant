import { randomUUID } from 'node:crypto';
import { AddressInfo } from 'node:net';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/modules/prisma/prisma.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;
export interface Reply { status: number; body: Json }
type Call = (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<Reply>;

const PASSWORD = 'clave-de-prueba';

export interface Shop {
  tenantId: string;
  branchId: string;
  owner: Call;
  cashier: Call;
  cashierId: string;
  /** Producto de Bs 40. */
  productId: string;
}

/** La API real en un puerto libre, con la misma configuración que producción. */
export class Api {
  private ip = 0;
  private constructor(
    private readonly app: NestExpressApplication,
    private readonly url: string,
    readonly db: PrismaService,
  ) {}

  static async start(): Promise<Api> {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['fatal'] });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    return new Api(app, `http://127.0.0.1:${port}/api/v1`, app.get(PrismaService));
  }

  async stop(): Promise<void> {
    await this.app.close();
  }

  /** Cada llamada sale de otra IP, salvo que se fije una: el límite por IP tiene su propia prueba. */
  request: Call = async (method, path, body, headers = {}) => {
    const n = this.ip++;
    const response = await fetch(this.url + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };

  as(token: string): Call {
    return (method, path, body, headers) => this.request(method, path, body, { authorization: `Bearer ${token}`, ...headers });
  }

  admin: Call = (method, path, body) =>
    this.request(method, `/admin${path}`, body, { 'x-admin-key': process.env.ADMIN_SECRET! });

  async login(email: string): Promise<Call> {
    const { status, body } = await this.request('POST', '/auth/login', { email, password: PASSWORD });
    if (status >= 300) throw new Error(`login ${status}: ${JSON.stringify(body)}`);
    return this.as(body.accessToken);
  }

  /** Un negocio nuevo con dueño, cajero, sucursal y un producto, creado por la API como en la vida real. */
  async createShop(plan = 'NEGOCIO'): Promise<Shop> {
    const id = randomUUID().slice(0, 8);
    const created = ok(await this.admin('POST', '/tenants', {
      businessName: `Negocio ${id}`, ownerName: 'Dueño', email: `owner-${id}@test.com`, password: PASSWORD,
    }));
    ok(await this.admin('PATCH', `/tenants/${created.tenantId}/plan`, { plan }));

    const owner = await this.login(`owner-${id}@test.com`);
    const branchId = ok(await owner('GET', '/branches'))[0].id as string;
    const cashierUser = ok(await owner('POST', '/auth/users', { name: 'Cajera', email: `cajera-${id}@test.com`, password: PASSWORD, branchId }));
    const category = ok(await owner('POST', '/categories', { name: 'Platos' }));
    const product = ok(await owner('POST', '/products', { categoryId: category.id, name: 'Silpancho', price: 40 }));

    return {
      tenantId: created.tenantId, branchId, owner,
      cashier: await this.login(`cajera-${id}@test.com`),
      cashierId: cashierUser.id, productId: product.id,
    };
  }
}

/** Devuelve el cuerpo o falla mostrando qué respondió la API. */
export function ok({ status, body }: Reply): Json {
  if (status >= 300) throw new Error(`HTTP ${status}: ${JSON.stringify(body)}`);
  return body;
}

export const newOrder = (shop: Shop, method?: 'CASH' | 'QR', quantity = 1) => ({
  branchId: shop.branchId,
  type: 'DINE_IN',
  items: [{ productId: shop.productId, quantity }],
  ...(method ? { payments: [{ method, amount: 40 * quantity }] } : {}),
});

import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DeletedTenantDto, TenantDataSummaryDto } from '@pos/shared';
import { PrismaService } from '../../../prisma/prisma.service';
import { RemovedFiles, TenantDataPort, WipeRefusal } from '../../domain/ports/tenant-data.port';

/** Un negocio con años de ventas tarda más que los 5 s por defecto de Prisma. */
const TX = { maxWait: 10_000, timeout: 55_000 };

/** Lo que se espera a las ventas que estaban a medio guardar durante un reinicio. */
const LATE_SALES_MS = 1_500;

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

@Injectable()
export class TenantDataRepository implements TenantDataPort {
  constructor(private readonly prisma: PrismaService) {}

  async summary(tenantId: string): Promise<TenantDataSummaryDto | null> {
    const row = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        _count: {
          select: {
            orders: true, cashSessions: true, expenses: true, raffles: true, customers: true,
            products: true, users: true, branches: true, payments: true,
          },
        },
      },
    });
    if (!row) return null;
    const openCashSessions = await this.prisma.cashSession.count({ where: { tenantId, status: 'OPEN' } });
    return { ...row._count, openCashSessions };
  }

  async reset(tenantId: string, confirmName: string, customers: boolean): Promise<WipeRefusal | null> {
    const refused = await this.prisma.$transaction(async (tx) => {
      const { refusal } = await this.lock(tx, tenantId, confirmName);
      if (refusal) return refusal;
      await this.deleteOperation(tx, tenantId);
      if (customers) await tx.customer.deleteMany({ where: { tenantId } });
      return null;
    }, TX);
    if (refused) return refused;

    // Una venta que tomó su número justo antes del borrado se guarda justo después, con el número
    // viejo, que más adelante se repetiría: es parte de lo borrado. Se reconoce por el número y no por
    // la hora (la diferencia es de milisegundos): pasa del contador nuevo, o repite el de otra posterior.
    await new Promise((resolve) => setTimeout(resolve, LATE_SALES_MS));
    await this.prisma.$executeRaw`
      DELETE FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND (o.order_number > (SELECT COALESCE(MAX(s.last_number), 0) FROM branch_order_sequences s
                               WHERE s.tenant_id = o.tenant_id AND s.branch_id = o.branch_id)
          OR EXISTS (SELECT 1 FROM orders x
                     WHERE x.tenant_id = o.tenant_id AND x.branch_id = o.branch_id AND x.order_number = o.order_number
                       AND (x.created_at, x.id) > (o.created_at, o.id)))`;
    return null;
  }

  async remove(tenantId: string, confirmName: string): Promise<WipeRefusal | RemovedFiles> {
    return this.prisma.$transaction(async (tx) => {
      const { refusal, tenant } = await this.lock(tx, tenantId, confirmName);
      if (refusal) return refusal;
      if (tenant.isActive) return 'STILL_ACTIVE';

      const files = await this.photosOf(tx, tenantId);
      const payments = await tx.tenantPayment.findMany({ where: { tenantId } });
      const deletedAt = new Date();
      await tx.deletedTenantPayment.createMany({
        data: payments.map(({ periodYear, periodMonth, amountBs, paidAt }) => ({
          tenantName: tenant.name, periodYear, periodMonth, amountBs, paidAt, deletedAt,
        })),
      });

      await this.deleteOperation(tx, tenantId);
      // Lo demás (catálogo, clientes, equipo, sucursales, cobros) cae con el negocio.
      await tx.tenant.delete({ where: { id: tenantId } });
      return files;
    }, TX);
  }

  async listDeleted(): Promise<DeletedTenantDto[]> {
    const rows = await this.prisma.deletedTenantPayment.findMany({
      orderBy: [{ deletedAt: 'desc' }, { tenantName: 'asc' }, { periodYear: 'asc' }, { periodMonth: 'asc' }],
    });
    const groups = new Map<string, DeletedTenantDto>();
    for (const r of rows) {
      const deletedAt = r.deletedAt.toISOString();
      const key = `${deletedAt} ${r.tenantName}`;
      const group = groups.get(key) ?? { tenantName: r.tenantName, deletedAt, totalBs: 0, payments: [] };
      group.totalBs += Number(r.amountBs);
      group.payments.push({
        periodYear: r.periodYear, periodMonth: r.periodMonth, amountBs: Number(r.amountBs), paidAt: r.paidAt.toISOString(),
      });
      groups.set(key, group);
    }
    return [...groups.values()];
  }

  /**
   * Bloquea la fila del negocio: una venta que entre en ese momento espera (su clave foránea necesita
   * esa fila) y queda entera después, nunca a medias. Los demás negocios no esperan nada.
   */
  private async lock(tx: Prisma.TransactionClient, tenantId: string, confirmName: string): Promise<
    { refusal: WipeRefusal; tenant?: undefined } | { refusal: null; tenant: { name: string; isActive: boolean } }
  > {
    const [tenant] = await tx.$queryRaw<{ name: string; isActive: boolean }[]>`
      SELECT name, is_active AS "isActive" FROM tenants WHERE id = ${tenantId} FOR UPDATE`;
    if (!tenant) return { refusal: 'NOT_FOUND' };
    if (!sameName(tenant.name, confirmName)) return { refusal: 'WRONG_NAME' };
    if (await this.isReferencedByOthers(tx, tenantId)) return { refusal: 'SHARED_DATA' };
    return { refusal: null, tenant };
  }

  /**
   * ¿Alguna fila de otro negocio apunta a una de este? No debería existir, pero si existiera, el
   * borrado en cascada se la llevaría. Lee las claves foráneas de la base: una tabla nueva queda cubierta.
   */
  private async isReferencedByOthers(tx: Prisma.TransactionClient, tenantId: string): Promise<boolean> {
    const links = await tx.$queryRaw<{ child: string; col: string; parent: string }[]>`
      SELECT quote_ident(ch.relname) AS child, quote_ident(a.attname) AS col, quote_ident(pa.relname) AS parent
      FROM pg_constraint c
      JOIN pg_class ch ON ch.oid = c.conrelid
      JOIN pg_class pa ON pa.oid = c.confrelid
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
        AND EXISTS (SELECT 1 FROM pg_attribute t WHERE t.attrelid = ch.oid AND t.attname = 'tenant_id')
        AND EXISTS (SELECT 1 FROM pg_attribute t WHERE t.attrelid = pa.oid AND t.attname = 'tenant_id')`;
    // Los nombres salen del catálogo de Postgres ya escapados; el id viaja como parámetro.
    const checks = links.map(({ child, col, parent }) => Prisma.sql`
      EXISTS (SELECT 1 FROM ${Prisma.raw(parent)} p JOIN ${Prisma.raw(child)} x ON x.${Prisma.raw(col)} = p.id
              WHERE p.tenant_id = ${tenantId} AND x.tenant_id <> ${tenantId})`);
    const [{ shared }] = await tx.$queryRaw<{ shared: boolean }[]>`SELECT (${Prisma.join(checks, ' OR ')}) AS shared`;
    return shared;
  }

  /** Lo que se genera al trabajar. Ítems, cobros, premios, tickets y ganadores caen con su padre. */
  private async deleteOperation(tx: Prisma.TransactionClient, tenantId: string): Promise<void> {
    const where = { tenantId };
    await tx.raffle.deleteMany({ where });
    await tx.expense.deleteMany({ where });
    await tx.cashSession.deleteMany({ where });
    await tx.order.deleteMany({ where });
    await tx.branchOrderSequence.deleteMany({ where });
  }

  private async photosOf(tx: Prisma.TransactionClient, tenantId: string): Promise<RemovedFiles> {
    const own = await tx.product.findMany({ where: { tenantId, imageUrl: { not: null } }, select: { imageUrl: true } });
    const folder = `/uploads/${tenantId}/`;
    const loose = [...new Set(own.map((p) => p.imageUrl!).filter((url) => !url.startsWith(folder)))];
    const others = await tx.product.findMany({
      where: { tenantId: { not: tenantId }, OR: [{ imageUrl: { startsWith: folder } }, { imageUrl: { in: loose } }] },
      select: { imageUrl: true },
    });
    return { loose, keep: others.map((p) => p.imageUrl!) };
  }
}

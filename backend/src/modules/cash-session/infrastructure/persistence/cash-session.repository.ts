import { Injectable } from '@nestjs/common';
import { CashSessionStatus, PaymentMethod } from '@pos/shared';
import { CashSession } from '../../domain/entities/cash-session.entity';
import { CashSessionRepositoryPort } from '../../domain/ports/cash-session-repository.port';
import { PrismaService } from '../../../prisma/prisma.service';
import { CashSession as PrismaCashSession } from '@prisma/client';

function toDomain(row: PrismaCashSession): CashSession {
  return CashSession.reconstitute({
    id: row.id,
    tenantId: row.tenantId,
    branchId: row.branchId,
    openedBy: row.openedBy,
    closedBy: row.closedBy,
    openingAmount: Number(row.openingAmount),
    closingAmount: row.closingAmount !== null ? Number(row.closingAmount) : null,
    expectedAmount: row.expectedAmount !== null ? Number(row.expectedAmount) : null,
    difference: row.difference !== null ? Number(row.difference) : null,
    status: row.status as CashSessionStatus,
    openedAt: row.openedAt,
    closedAt: row.closedAt,
    notes: row.notes,
  });
}

@Injectable()
export class CashSessionRepository implements CashSessionRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async save(session: CashSession): Promise<CashSession> {
    const data = {
      id: session.id,
      tenantId: session.tenantId,
      branchId: session.branchId,
      openedBy: session.openedBy,
      closedBy: session.closedBy,
      openingAmount: session.openingAmount,
      closingAmount: session.closingAmount,
      expectedAmount: session.expectedAmount,
      difference: session.difference,
      status: session.status,
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      notes: session.notes,
    };

    const row = await this.prisma.cashSession.upsert({
      where: { id: session.id },
      create: data,
      update: data,
    });
    return toDomain(row);
  }

  async close(session: CashSession): Promise<CashSession | null> {
    // La condición va en el UPDATE: si dos personas cierran a la vez, solo una gana y su conteo queda.
    const { count } = await this.prisma.cashSession.updateMany({
      where: { id: session.id, tenantId: session.tenantId, status: CashSessionStatus.OPEN },
      data: {
        closedBy: session.closedBy,
        closingAmount: session.closingAmount,
        expectedAmount: session.expectedAmount,
        difference: session.difference,
        status: session.status,
        closedAt: session.closedAt,
        notes: session.notes,
      },
    });
    return count === 1 ? session : null;
  }

  async findOpenByBranch(tenantId: string, branchId: string): Promise<CashSession | null> {
    const row = await this.prisma.cashSession.findFirst({
      where: { tenantId, branchId, status: CashSessionStatus.OPEN },
    });
    return row ? toDomain(row) : null;
  }

  async findById(id: string, tenantId: string): Promise<CashSession | null> {
    const row = await this.prisma.cashSession.findFirst({
      where: { id, tenantId },
    });
    return row ? toDomain(row) : null;
  }

  async findByBranch(tenantId: string, branchId: string, limit = 20): Promise<CashSession[]> {
    const rows = await this.prisma.cashSession.findMany({
      where: { tenantId, branchId },
      orderBy: { openedAt: 'desc' },
      take: limit,
    });
    return rows.map(toDomain);
  }

  async findClosedPage(tenantId: string, branchId: string, limit: number, offset: number) {
    const where = { tenantId, branchId, status: CashSessionStatus.CLOSED };
    const [rows, total] = await Promise.all([
      this.prisma.cashSession.findMany({
        where,
        orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.cashSession.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async userNames(tenantId: string, ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { tenantId, id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  async getCashSalesDuringSession(tenantId: string, branchId: string, from: Date): Promise<number> {
    const result = await this.prisma.$queryRaw<[{ cash_total: number }]>`
      SELECT COALESCE(SUM(op.amount), 0) AS cash_total
      FROM order_payments op
      JOIN orders o ON o.id = op.order_id
      WHERE o.tenant_id = ${tenantId}
        AND o.branch_id = ${branchId}
        AND op.method = ${PaymentMethod.CASH}
        AND o.status != 'CANCELLED'
        AND op.created_at >= ${from}`;

    return Number(result[0]?.cash_total ?? 0);
  }
}

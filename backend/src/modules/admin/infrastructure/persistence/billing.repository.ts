import { Injectable } from '@nestjs/common';
import { Prisma, TenantBilling, TenantBillingMessage, TenantPayment } from '@prisma/client';
import { BillingMessageType, SaasPlan, TenantBillingMessageDto, TenantPaymentDto } from '@pos/shared';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  BillingConfig, BillingRepositoryPort, BillingSnapshot, NewBillingMessage, NewTenantPayment,
} from '../../domain/ports/billing-repository.port';

const SNAPSHOT_INCLUDE = {
  planRel: { select: { priceBs: true } },
  billing: true,
  payments: { orderBy: { paidAt: 'desc' } },
  billingMessages: { orderBy: { sentAt: 'desc' }, take: 1 },
} satisfies Prisma.TenantInclude;

type TenantWithBilling = Prisma.TenantGetPayload<{ include: typeof SNAPSHOT_INCLUDE }>;

function toPaymentDto(row: TenantPayment): TenantPaymentDto {
  return {
    id:          row.id,
    periodYear:  row.periodYear,
    periodMonth: row.periodMonth,
    amountBs:    Number(row.amountBs),
    note:        row.note,
    paidAt:      row.paidAt.toISOString(),
  };
}

function toMessageDto(row: TenantBillingMessage): TenantBillingMessageDto {
  return {
    id:          row.id,
    type:        row.type as BillingMessageType,
    periodYear:  row.periodYear,
    periodMonth: row.periodMonth,
    sentAt:      row.sentAt.toISOString(),
  };
}

function toConfig(row: TenantBilling | null): BillingConfig | null {
  if (!row) return null;
  return {
    contactName:     row.contactName,
    whatsapp:        row.whatsapp,
    monthlyAmountBs: row.monthlyAmountBs === null ? null : Number(row.monthlyAmountBs),
    dueDay:          row.dueDay,
    startYear:       row.startYear,
    startMonth:      row.startMonth,
  };
}

function toSnapshot(row: TenantWithBilling): BillingSnapshot {
  return {
    tenantId:    row.id,
    tenantName:  row.name,
    isActive:    row.isActive,
    plan:        row.plan as SaasPlan,
    planPriceBs: Number(row.planRel.priceBs),
    config:      toConfig(row.billing),
    paidPeriods: row.payments.map((p) => ({ year: p.periodYear, month: p.periodMonth })),
    lastPayment: row.payments[0] ? toPaymentDto(row.payments[0]) : null,
    lastMessage: row.billingMessages[0] ? toMessageDto(row.billingMessages[0]) : null,
  };
}

@Injectable()
export class BillingRepository implements BillingRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<BillingSnapshot[]> {
    // Un negocio paga unos 12 meses al año: traer todos sus pagos es barato y
    // evita una consulta por negocio.
    const rows = await this.prisma.tenant.findMany({ include: SNAPSHOT_INCLUDE, orderBy: { name: 'asc' } });
    return rows.map(toSnapshot);
  }

  async findOne(tenantId: string): Promise<BillingSnapshot | null> {
    const row = await this.prisma.tenant.findUnique({ where: { id: tenantId }, include: SNAPSHOT_INCLUDE });
    return row ? toSnapshot(row) : null;
  }

  async saveConfig(tenantId: string, config: BillingConfig): Promise<void> {
    const data = {
      contactName:     config.contactName,
      whatsapp:        config.whatsapp,
      monthlyAmountBs: config.monthlyAmountBs,
      dueDay:          config.dueDay,
      startYear:       config.startYear,
      startMonth:      config.startMonth,
    };
    await this.prisma.tenantBilling.upsert({
      where:  { tenantId },
      create: { tenantId, ...data },
      update: data,
    });
  }

  async saveWhatsapp(tenantId: string, whatsapp: string | null): Promise<boolean> {
    const { count } = await this.prisma.tenantBilling.updateMany({ where: { tenantId }, data: { whatsapp } });
    return count > 0;
  }

  async listPayments(tenantId: string): Promise<TenantPaymentDto[]> {
    const rows = await this.prisma.tenantPayment.findMany({
      where:   { tenantId },
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
    });
    return rows.map(toPaymentDto);
  }

  async createPayment(payment: NewTenantPayment): Promise<TenantPaymentDto | null> {
    try {
      const row = await this.prisma.tenantPayment.create({ data: payment });
      return toPaymentDto(row);
    } catch (err) {
      // Único por negocio y mes: dos clics seguidos o dos pestañas no duplican el pago.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return null;
      throw err;
    }
  }

  async createMessage(message: NewBillingMessage): Promise<TenantBillingMessageDto> {
    return toMessageDto(await this.prisma.tenantBillingMessage.create({ data: message }));
  }

  async listMessages(tenantId: string, limit: number): Promise<TenantBillingMessageDto[]> {
    const rows = await this.prisma.tenantBillingMessage.findMany({
      where: { tenantId }, orderBy: { sentAt: 'desc' }, take: limit,
    });
    return rows.map(toMessageDto);
  }

  async deletePayment(tenantId: string, paymentId: string): Promise<boolean> {
    const { count } = await this.prisma.tenantPayment.deleteMany({ where: { id: paymentId, tenantId } });
    return count > 0;
  }
}

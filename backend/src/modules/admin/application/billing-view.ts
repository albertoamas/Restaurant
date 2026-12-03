import { NotFoundException } from '@nestjs/common';
import { TenantBillingDto } from '@pos/shared';
import { toBoliviaDateString } from '../../../common/utils/timezone.util';
import { billingStanding } from '../domain/billing-calendar';
import { BillingRepositoryPort, BillingSnapshot } from '../domain/ports/billing-repository.port';

/** Día de vencimiento cuando el negocio todavía no tiene datos de cobro. */
export const DEFAULT_DUE_DAY = 29;

/**
 * La fila de Cobros de un negocio, calculada para `today` ("YYYY-MM-DD" en hora Bolivia).
 * Único lugar que decide estado, meses adeudados y monto: la lista, la configuración y los
 * pagos devuelven lo mismo.
 */
export function toBillingDto(s: BillingSnapshot, today: string): TenantBillingDto {
  const monthlyAmountBs = s.config?.monthlyAmountBs ?? s.planPriceBs;
  const base = {
    tenantId:       s.tenantId,
    tenantName:     s.tenantName,
    isActive:       s.isActive,
    plan:           s.plan,
    contactName:    s.config?.contactName ?? null,
    whatsapp:       s.config?.whatsapp ?? null,
    customAmountBs: s.config?.monthlyAmountBs ?? null,
    planPriceBs:    s.planPriceBs,
    monthlyAmountBs,
    dueDay:         s.config?.dueDay ?? DEFAULT_DUE_DAY,
    lastPayment:    s.lastPayment,
    lastMessage:    s.lastMessage,
  };

  if (!s.config) {
    return {
      ...base, configured: false, start: null, status: 'SIN_CONFIGURAR', unpaid: [], overdue: [], owedBs: 0, overdueBs: 0,
    };
  }

  const start = { year: s.config.startYear, month: s.config.startMonth };
  const standing = billingStanding({ today, start, dueDay: s.config.dueDay, paid: s.paidPeriods });
  return {
    ...base,
    configured: true,
    start,
    ...standing,
    owedBs:    Math.round(standing.unpaid.length * monthlyAmountBs * 100) / 100,
    overdueBs: Math.round(standing.overdue.length * monthlyAmountBs * 100) / 100,
  };
}

/** Hoy en hora Bolivia, para calcular la situación de cobro. */
export const billingToday = () => toBoliviaDateString(new Date());

export async function snapshotOrFail(repo: BillingRepositoryPort, tenantId: string): Promise<BillingSnapshot> {
  const snapshot = await repo.findOne(tenantId);
  if (!snapshot) throw new NotFoundException('Negocio no encontrado');
  return snapshot;
}

import type { SaasPlan } from './enums';

/** Un mes de mensualidad. `month` va de 1 a 12. */
export interface BillingPeriod {
  year: number;
  month: number;
}

/**
 * Situación de cobro de un negocio, con la fecha de hoy en Bolivia:
 * - SIN_CONFIGURAR: todavía no se cargaron sus datos de cobro.
 * - AL_DIA: no debe ningún mes hasta el actual.
 * - PENDIENTE: debe el mes actual, pero todavía no pasó su fecha límite.
 * - VENCIDO: debe al menos un mes cuya fecha límite ya pasó.
 * La suspensión no es un estado de cobro: es `isActive` del negocio.
 */
export type TenantBillingStatus = 'SIN_CONFIGURAR' | 'AL_DIA' | 'PENDIENTE' | 'VENCIDO';

/** Las cuatro plantillas de mensaje de cobro. */
export type BillingMessageType = 'RECORDATORIO' | 'AVISO_SUSPENSION' | 'SUSPENDIDO' | 'RENOVACION';

export const BILLING_MESSAGE_TYPES: readonly BillingMessageType[] = [
  'RECORDATORIO', 'AVISO_SUSPENSION', 'SUSPENDIDO', 'RENOVACION',
];

/** Mensaje de cobro abierto en WhatsApp (o copiado) por el admin. */
export interface TenantBillingMessageDto {
  id: string;
  type: BillingMessageType;
  periodYear: number | null;
  periodMonth: number | null;
  sentAt: string;
}

export interface LogBillingMessageRequest {
  type: BillingMessageType;
  periodYear?: number;
  periodMonth?: number;
}

/** Lo que muestra la ficha debajo de la línea de tiempo. */
export interface TenantBillingHistoryDto {
  payments: TenantPaymentDto[];
  /** Los más recientes primero. */
  messages: TenantBillingMessageDto[];
}

export interface TenantPaymentDto {
  id: string;
  periodYear: number;
  periodMonth: number;
  amountBs: number;
  note: string | null;
  paidAt: string;
}

/** Fila de la pestaña Cobros de /admin. */
export interface TenantBillingDto {
  tenantId: string;
  tenantName: string;
  isActive: boolean;
  plan: SaasPlan;
  configured: boolean;
  contactName: string | null;
  /** Solo dígitos con código de país, ej. "59171234567". */
  whatsapp: string | null;
  /** Precio especial de este negocio; null = cobra el precio del plan. */
  customAmountBs: number | null;
  planPriceBs: number;
  /** Lo que se le cobra por mes: el precio especial o el del plan. */
  monthlyAmountBs: number;
  dueDay: number;
  /** Primer mes cobrado; null si no está configurado. */
  start: BillingPeriod | null;
  status: TenantBillingStatus;
  /** Meses sin pago desde `start` hasta el actual, del más antiguo al más nuevo. */
  unpaid: BillingPeriod[];
  /** Los de `unpaid` cuya fecha límite ya pasó. */
  overdue: BillingPeriod[];
  /** `unpaid.length * monthlyAmountBs`: lo vencido más lo que está por vencer. */
  owedBs: number;
  /** `overdue.length * monthlyAmountBs`: solo lo vencido (lo que justifica suspender). */
  overdueBs: number;
  lastPayment: TenantPaymentDto | null;
  lastMessage: TenantBillingMessageDto | null;
}

export interface UpdateTenantBillingRequest {
  contactName: string | null;
  whatsapp: string | null;
  customAmountBs: number | null;
  dueDay: number;
  startYear: number;
  startMonth: number;
}

export interface RegisterTenantPaymentRequest {
  periodYear: number;
  periodMonth: number;
  amountBs: number;
  note?: string;
  /** Si el negocio está suspendido, reactivarlo en la misma operación. */
  reactivate?: boolean;
}

export interface RegisterTenantPaymentResponse {
  billing: TenantBillingDto;
  payment: TenantPaymentDto;
  /** true si el pago reactivó un negocio suspendido. */
  reactivated: boolean;
}

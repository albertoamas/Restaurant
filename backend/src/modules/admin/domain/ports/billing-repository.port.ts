import { BillingMessageType, BillingPeriod, SaasPlan, TenantBillingMessageDto, TenantPaymentDto } from '@pos/shared';

export const BILLING_REPOSITORY_PORT = 'BillingRepositoryPort';

/** Datos de cobro guardados de un negocio (la fila de `tenant_billing`). */
export interface BillingConfig {
  contactName: string | null;
  whatsapp: string | null;
  monthlyAmountBs: number | null;
  dueDay: number;
  startYear: number;
  startMonth: number;
}

/** Todo lo necesario para calcular la situación de cobro de un negocio. */
export interface BillingSnapshot {
  tenantId: string;
  tenantName: string;
  isActive: boolean;
  plan: SaasPlan;
  planPriceBs: number;
  config: BillingConfig | null;
  paidPeriods: BillingPeriod[];
  lastPayment: TenantPaymentDto | null;
  lastMessage: TenantBillingMessageDto | null;
}

export interface NewBillingMessage {
  tenantId: string;
  type: BillingMessageType;
  periodYear: number | null;
  periodMonth: number | null;
}

export interface NewTenantPayment {
  tenantId: string;
  periodYear: number;
  periodMonth: number;
  amountBs: number;
  note: string | null;
}

export interface BillingRepositoryPort {
  /** Un snapshot por negocio, con o sin datos de cobro. */
  findAll(): Promise<BillingSnapshot[]>;
  findOne(tenantId: string): Promise<BillingSnapshot | null>;
  saveConfig(tenantId: string, config: BillingConfig): Promise<void>;
  /** Devuelve false si el negocio todavía no tiene datos de cobro. */
  saveWhatsapp(tenantId: string, whatsapp: string | null): Promise<boolean>;
  listPayments(tenantId: string): Promise<TenantPaymentDto[]>;
  /** Devuelve null si ese mes ya tenía un pago (único por negocio y mes). */
  createPayment(payment: NewTenantPayment): Promise<TenantPaymentDto | null>;
  /** Devuelve false si el pago no existe o es de otro negocio. */
  deletePayment(tenantId: string, paymentId: string): Promise<boolean>;
  createMessage(message: NewBillingMessage): Promise<TenantBillingMessageDto>;
  /** Los más recientes primero. */
  listMessages(tenantId: string, limit: number): Promise<TenantBillingMessageDto[]>;
}

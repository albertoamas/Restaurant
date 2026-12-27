/** Cuánto tiene guardado un negocio: lo que se muestra antes de reiniciarlo o eliminarlo. */
export interface TenantDataSummaryDto {
  orders: number;
  cashSessions: number;
  openCashSessions: number;
  expenses: number;
  raffles: number;
  customers: number;
  products: number;
  users: number;
  branches: number;
  /** Mensualidades cobradas: se conservan aunque el negocio se elimine. */
  payments: number;
}

/** Datos del dueño que edita el admin. `whatsapp` ausente = no se toca. */
export interface UpdateOwnerRequest {
  name: string;
  email: string;
  whatsapp?: string | null;
}

export interface OwnerDto {
  name: string;
  email: string;
  whatsapp: string | null;
}

/** Mensualidades que quedaron de un negocio eliminado. */
export interface DeletedTenantDto {
  tenantName: string;
  deletedAt: string;
  totalBs: number;
  payments: { periodYear: number; periodMonth: number; amountBs: number; paidAt: string }[];
}

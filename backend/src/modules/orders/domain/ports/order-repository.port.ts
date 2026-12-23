import {
  BranchDailySeriesItemDto,
  BranchReportDto,
  CashierReportDto,
  DailySeriesItemDto,
  DayHourDataDto,
  HourlyDataDto,
  OrderStatus,
  PaymentMethod,
  TopCategoryDto,
  TopCustomerDto,
  TopProductDto,
} from '@pos/shared';
import { Order } from '../entities/order.entity';

/**
 * `closed`: ya no pide nada (cancelado, o entregado y cobrado). `open`: todo lo demás. Es la misma
 * regla que `isClosedOrder` del frontend: la vista Operación muestra los abiertos completos y
 * pagina los terminados.
 */
export type OrderState = 'open' | 'closed';

export interface OrderFilters {
  state?: OrderState;
  date?: string;
  from?: string;
  to?: string;
  status?: OrderStatus;
  branchId?: string;
  customerId?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface DailyReportResult {
  totalSales: number;
  orderCount: number;
  averageTicket: number;
  paymentBreakdown: {
    cash: number;
    qr: number;
    transfer: number;
    cortesia: number;
  };
  ordersByType: {
    dineIn: number;
    takeout: number;
    delivery: number;
  };
}

export interface OrderRepositoryPort {
  save(order: Order): Promise<Order>;
  update(order: Order): Promise<Order>;
  findById(id: string, tenantId: string): Promise<Order | null>;
  findAll(tenantId: string, filters?: OrderFilters): Promise<{ data: Order[]; total: number }>;
  getNextOrderNumber(tenantId: string, branchId: string, boliviaDateStr: string, resetPeriod?: string): Promise<number>;
  registerPayments(
    orderId: string,
    tenantId: string,
    payments: { id: string; method: PaymentMethod; amount: number }[],
    dominantMethod: PaymentMethod,
  ): Promise<Order | null>;
  /**
   * Persists new / merged items and recalculates the order total.
   * Optionally creates an additional payment record (for already-paid orders).
   */
  addItems(
    orderId: string,
    tenantId: string,
    mergedItems: import('../entities/order-item.entity').OrderItem[],
    newTotal: number,
    payment?: { id: string; method: PaymentMethod; amount: number },
    newDominantMethod?: PaymentMethod,
  ): Promise<Order>;
  getDailyReport(tenantId: string, date: string, branchId?: string | null): Promise<DailyReportResult>;
  /** `createdBy`: solo los pedidos que tomó ese usuario (la rendición de un cajero). */
  getReportByRange(tenantId: string, branchId: string | null, from: string, to: string, createdBy?: string): Promise<DailyReportResult>;
  getTopProducts(tenantId: string, branchId: string | null, from: string, to: string, categoryId?: string, limit?: number): Promise<TopProductDto[]>;
  getTopCustomers(tenantId: string, branchId: string | null, from: string, to: string, limit?: number): Promise<TopCustomerDto[]>;
  resetOrderSequences(tenantId: string, periods: string[]): Promise<void>;
  getDailySeries(tenantId: string, branchId: string | null, from: string, to: string): Promise<DailySeriesItemDto[]>;
  getByCashier(tenantId: string, branchId: string | null, from: string, to: string): Promise<CashierReportDto[]>;
  /** Comparativa entre sucursales: siempre todas las activas del tenant, sin filtro de sucursal. */
  getByBranch(tenantId: string, from: string, to: string): Promise<BranchReportDto[]>;
  /** Ventas por día y sucursal, para comparar la evolución de cada local. */
  getDailySeriesByBranch(tenantId: string, from: string, to: string): Promise<BranchDailySeriesItemDto[]>;
  getTopCategories(tenantId: string, branchId: string | null, from: string, to: string, limit?: number): Promise<TopCategoryDto[]>;
  getByHour(tenantId: string, branchId: string | null, from: string, to: string): Promise<HourlyDataDto[]>;
  getByDayHour(tenantId: string, branchId: string | null, from: string, to: string): Promise<DayHourDataDto[]>;
}

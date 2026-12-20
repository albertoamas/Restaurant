import { Customer } from '../entities/customer.entity';
import { CustomerSearchResult, CustomerStatsDto } from '@pos/shared';

export const CUSTOMER_REPOSITORY_PORT = 'CustomerRepositoryPort';

/** Cifras crudas de las compras de un cliente; el caso de uso arma el resumen. */
export interface CustomerHistoryFigures {
  createdAt: Date;
  purchaseCount: number;
  totalSpent: number;
  firstOrderAt: Date | null;
  /** El producto que aparece en más compras (desempata por unidades y luego por nombre). */
  favoriteProduct: string | null;
}

export interface CustomerRepositoryPort {
  save(customer: Customer): Promise<Customer>;
  findById(id: string, tenantId: string): Promise<Customer | null>;
  findByPhone(phone: string, tenantId: string): Promise<Customer | null>;
  findAll(tenantId: string, q?: string, page?: number, limit?: number, sortBy?: 'name' | 'totalSpent' | 'purchaseCount', sortDir?: 'asc' | 'desc', dateFrom?: string, dateTo?: string): Promise<{ data: CustomerStatsDto[]; total: number }>;
  findOneWithStats(id: string, tenantId: string): Promise<CustomerStatsDto | null>;
  search(q: string, tenantId: string): Promise<CustomerSearchResult[]>;
  /** Los últimos clientes que hicieron un pedido (no cancelado), del más reciente al más viejo. */
  recent(tenantId: string, limit: number): Promise<CustomerSearchResult[]>;
  /** null si el cliente no existe en el negocio. */
  historyFigures(id: string, tenantId: string): Promise<CustomerHistoryFigures | null>;
  /** Tiene tickets en un sorteo sin terminar o figura como ganador (aunque esté anulado) en alguno. */
  isInvolvedInRaffles(id: string, tenantId: string): Promise<boolean>;
  delete(id: string, tenantId: string): Promise<void>;
}

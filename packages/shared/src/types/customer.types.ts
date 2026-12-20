export interface CustomerDto {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CustomerStatsDto extends CustomerDto {
  purchaseCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

/**
 * Datos de la ficha del cliente que la fila de la lista no trae. "Compra" se cuenta igual que en
 * la lista: pedido no cancelado con al menos un pago que no es cortesía.
 */
export interface CustomerSummaryDto {
  customerId: string;
  /** Lo primero entre su primera compra y su alta en el sistema. */
  customerSince: string;
  /** null si todavía no compró. */
  averageTicket: number | null;
  /** El producto que aparece en más de sus compras; null si todavía no compró. */
  favoriteProduct: string | null;
}

export interface CustomerSearchResult {
  id: string;
  name: string;
  phone: string | null;
  purchaseCount: number;
}

export interface CreateCustomerRequest {
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export interface UpdateCustomerRequest {
  name?: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
}


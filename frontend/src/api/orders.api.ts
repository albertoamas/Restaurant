import client from './client';
import { saleKeyFor } from '../utils/sale-key';
import type { OrderDto, CreateOrderRequest, OrderStatus, CreateOrderPaymentRequest, OrderType, PaymentMethod, AddOrderItemsRequest } from '@pos/shared';

export interface EditOrderRequest {
  type?: OrderType;
  notes?: string | null;
  customerId?: string | null;
  createCustomer?: { name: string; phone?: string; email?: string };
  paymentMethod?: PaymentMethod;
}

export interface OrdersParams {
  date?: string;
  from?: string;
  to?: string;
  status?: OrderStatus;
  /** `closed`: cancelado, o entregado y cobrado. `open`: el resto. */
  state?: 'open' | 'closed';
  branchId?: string;
  customerId?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export const ordersApi = {
  /** La clave va en un encabezado: un servidor que no la conozca la ignora. */
  create: (data: CreateOrderRequest) =>
    client.post<OrderDto>('/api/v1/orders', data, { headers: { 'Idempotency-Key': saleKeyFor(data) } }).then((r) => r.data),

  getAll: (params?: OrdersParams) =>
    client.get<{ data: OrderDto[]; total: number }>('/api/v1/orders', { params }).then((r) => r.data),

  getOne: (id: string) =>
    client.get<OrderDto>(`/api/v1/orders/${id}`).then((r) => r.data),

  /** `reason`: solo al cancelar. */
  updateStatus: (id: string, status: OrderStatus, reason?: string) =>
    client.patch<OrderDto>(`/api/v1/orders/${id}/status`, { status, reason }).then((r) => r.data),

  registerPayments: (id: string, payments: CreateOrderPaymentRequest[]) =>
    client.post<OrderDto>(`/api/v1/orders/${id}/payments`, { payments }).then((r) => r.data),

  update: (id: string, data: EditOrderRequest) =>
    client.patch<OrderDto>(`/api/v1/orders/${id}`, data).then((r) => r.data),

  addItems: (id: string, data: AddOrderItemsRequest) =>
    client.post<OrderDto>(`/api/v1/orders/${id}/items`, data).then((r) => r.data),

  resetSequence: () =>
    client.post<{ reset: boolean }>('/api/v1/orders/reset-sequence').then((r) => r.data),
};

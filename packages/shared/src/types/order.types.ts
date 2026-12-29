import { OrderType, OrderStatus, PaymentMethod } from './enums';
import { CreateCustomerRequest } from './customer.types';

export interface CreateOrderItemRequest {
  productId: string;
  quantity: number;
  /** Lo elegido, repetido si se repite (dos veces chocolate). Falta si el producto no pide nada. */
  optionIds?: string[];
}

export interface OrderPaymentDto {
  method: PaymentMethod;
  amount: number;
}

export interface CreateOrderPaymentRequest {
  method: PaymentMethod;
  amount: number;
}

export interface CreateOrderRequest {
  branchId?: string;
  type: OrderType;
  payments?: CreateOrderPaymentRequest[];
  notes?: string;
  items: CreateOrderItemRequest[];
  customerId?: string;
  createCustomer?: CreateCustomerRequest;
}

export interface RegisterOrderPaymentsRequest {
  payments: CreateOrderPaymentRequest[];
}

export interface AddOrderItemsRequest {
  items: CreateOrderItemRequest[];
  /** Present only when the order is already paid — covers the price difference */
  payment?: CreateOrderPaymentRequest;
}

export interface OrderItemDto {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  /** Nombres de lo elegido, en el orden de la lista. */
  options?: string[];
}

export interface OrderDto {
  id: string;
  orderNumber: number;
  branchId: string;
  type: OrderType;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;  // dominant method (null when payment deferred)
  payments: OrderPaymentDto[];          // full breakdown (empty when payment deferred)
  isPaid: boolean;                      // true when at least one payment registered
  items: OrderItemDto[];
  subtotal: number;
  total: number;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  customerId?: string | null;
  customer?: { id: string; name: string; phone: string | null } | null;
  /** Quién anuló, cuándo y por qué. `null` si no está anulado o se anuló antes de registrarlo. */
  cancellation?: { byName: string | null; at: string; reason: string | null } | null;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
  /** Solo al anular. */
  reason?: string;
}

export interface DailyReportDto {
  date: string;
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

export interface TopProductDto {
  productId: string;
  productName: string;
  categoryId: string | null;
  categoryName: string | null;
  totalQuantity: number;
  totalRevenue: number;
}

export interface TopCustomerDto {
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  orderCount: number;
  totalSpent: number;
}

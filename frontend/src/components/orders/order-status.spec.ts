import { describe, it, expect } from 'vitest';
import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { splitOperationOrders, NEXT_STEP } from './order-status';

const order = (n: number, status: OrderStatus, isPaid: boolean, minute: number) =>
  ({ id: String(n), orderNumber: n, status, isPaid, createdAt: `2026-12-20T12:${String(minute).padStart(2, '0')}:00.000Z` }) as OrderDto;

describe('splitOperationOrders', () => {
  it('pone primero lo activo, del más viejo al más nuevo, y luego lo entregado sin cobrar', () => {
    const { open } = splitOperationOrders([
      order(1, OrderStatus.DELIVERED, false, 5),
      order(2, OrderStatus.PENDING, false, 30),
      order(3, OrderStatus.PREPARING, true, 10),
    ]);
    expect(open.map((o) => o.orderNumber)).toEqual([3, 2, 1]);
  });

  it('separa lo terminado (entregado y cobrado, o cancelado), lo más nuevo arriba', () => {
    const { open, closed } = splitOperationOrders([
      order(1, OrderStatus.DELIVERED, true, 5),
      order(2, OrderStatus.CANCELLED, false, 20),
      order(3, OrderStatus.PENDING, false, 10),
    ]);
    expect(open.map((o) => o.orderNumber)).toEqual([3]);
    expect(closed.map((o) => o.orderNumber)).toEqual([2, 1]);
  });
});

describe('NEXT_STEP', () => {
  it('el botón toma el color de la fase actual: pendiente ámbar, preparando azul', () => {
    expect(NEXT_STEP[OrderStatus.PENDING]?.variant).toBe('warning-solid');
    expect(NEXT_STEP[OrderStatus.PREPARING]?.variant).toBe('info');
  });
});

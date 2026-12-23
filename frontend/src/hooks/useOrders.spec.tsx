import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, SOCKET_EVENTS, type OrderDto } from '@pos/shared';
import type { OrdersParams } from '../api/orders.api';
import { useOrders } from './useOrders';

const handlers: Record<string, (o: OrderDto) => void> = {};
vi.mock('../context/socket.context', () => ({
  useSocket: () => ({ connected: true }),
  useSocketEvent: (event: string, handler: (o: OrderDto) => void) => { handlers[event] = handler; },
}));

let db: OrderDto[] = [];
const isClosed = (o: OrderDto) => o.status === OrderStatus.CANCELLED || (o.status === OrderStatus.DELIVERED && o.isPaid);
const getAll = vi.fn((p: OrdersParams) => {
  const rows = db
    .filter((o) => isClosed(o) === (p.state === 'closed') && (!p.status || o.status === p.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const limit = Math.min(p.limit!, 200);
  return Promise.resolve({ data: rows.slice((p.page! - 1) * limit, p.page! * limit), total: rows.length });
});
vi.mock('../api/orders.api', () => ({ ordersApi: { getAll: (p: OrdersParams) => getAll(p) } }));

const order = (n: number, status: OrderStatus, isPaid = true) => ({
  id: `o${n}`, branchId: 'b1', status, isPaid, orderNumber: n,
  createdAt: new Date(Date.UTC(2026, 11, 23, 13, n)).toISOString(),
}) as unknown as OrderDto;

function setup(filter = '') {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useOrders('2026-12-23', filter, 'b1'), { wrapper });
}

beforeEach(() => {
  getAll.mockClear();
  db = [order(0, OrderStatus.DELIVERED, false), ...Array.from({ length: 60 }, (_, i) => order(i + 1, OrderStatus.DELIVERED))];
});

describe('useOrders', () => {
  it('el pedido más viejo sin cobrar se ve siempre, aunque haya muchos después', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.open.map((o) => o.id)).toEqual(['o0']);
    expect(result.current.closed).toHaveLength(24);
    expect(result.current.closedTotal).toBe(60);
    act(() => result.current.closedPager.setPage(3));
    await waitFor(() => expect(result.current.closed).toHaveLength(12));
    expect(result.current.open.map((o) => o.id)).toEqual(['o0']);
  });

  it('trae todos los abiertos aunque pasen de 200', async () => {
    db = Array.from({ length: 230 }, (_, i) => order(i, OrderStatus.PENDING, false));
    const { result } = setup(OrderStatus.PENDING);
    await waitFor(() => expect(result.current.open).toHaveLength(230));
  });

  it('un pedido nuevo entra a los abiertos y al entregarse pasa a los terminados', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => handlers[SOCKET_EVENTS.ORDER_CREATED](order(100, OrderStatus.PENDING)));
    await waitFor(() => expect(result.current.open.map((o) => o.id)).toContain('o100'));
    act(() => handlers[SOCKET_EVENTS.ORDER_UPDATED](order(100, OrderStatus.DELIVERED)));
    await waitFor(() => expect(result.current.closed[0].id).toBe('o100'));
    // El mismo evento otra vez no lo duplica.
    act(() => handlers[SOCKET_EVENTS.ORDER_UPDATED](order(100, OrderStatus.DELIVERED)));
    expect(result.current.open.map((o) => o.id)).toEqual(['o0']);
    expect(result.current.closedTotal).toBe(61);
    expect(result.current.closed).toHaveLength(24);
  });

  it('con el filtro Pendientes no pide los terminados', async () => {
    const { result } = setup(OrderStatus.PENDING);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(getAll.mock.calls.every(([p]) => p.state === 'open')).toBe(true);
  });

  it('ignora pedidos de otra sucursal', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => handlers[SOCKET_EVENTS.ORDER_CREATED]({ ...order(100, OrderStatus.PENDING), branchId: 'b2' }));
    expect(result.current.open).toHaveLength(1);
  });
});

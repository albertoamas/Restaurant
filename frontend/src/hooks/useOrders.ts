import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { OrderStatus, SOCKET_EVENTS } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { ordersApi } from '../api/orders.api';
import { isClosedOrder, splitOperationOrders } from '../components/orders/order-status';
import { getBoliviaDayBounds, toBoliviaDateString } from '../utils/timezone';
import { useSocket, useSocketEvent } from '../context/socket.context';
import { fetchAll } from '../lib/fetch-all';
import { queryKeys } from '../lib/query-keys';
import { pageCount, usePagedQuery } from './usePagedQuery';

/** Terminados por página: 24 llena las filas de la grilla con 2, 3 o 4 columnas. */
const CLOSED_PAGE        = 24;
const FALLBACK_POLL_MS   = 30_000;
/** Espera tras el último evento antes de releer los terminados: agrupa ráfagas. */
const RECONCILE_DELAY_MS = 2_000;

type OrderPage = { data: OrderDto[]; total: number };

/** Pone el pedido en su lugar de la primera página de terminados (lo más nuevo arriba). */
export function insertClosed(page: OrderPage, order: OrderDto, pageSize: number): OrderPage {
  const data = [order, ...page.data]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, pageSize);
  return { data, total: page.total + 1 };
}

/**
 * Pedidos de un día para la vista Operación, en dos listas:
 *  - `open`: por preparar, entregar o cobrar. Siempre completa, sin páginas: un pedido viejo sin
 *    cobrar no puede quedar escondido detrás de otra página.
 *  - `closed`: cobrados y entregados, o cancelados. Por páginas.
 *
 * Tiempo real: los eventos del socket actualizan la caché al instante (`applyOrder`); si el cambio
 * no se puede ubicar en la página que se está viendo, se relee. Con el socket caído hay polling
 * cada 30 s, y al reconectar se relee todo.
 */
export function useOrders(date: string, statusFilter: string, branchId: string | null) {
  const queryClient     = useQueryClient();
  const { connected }   = useSocket();
  const wasConnectedRef = useRef<boolean | null>(null);
  const reconcileTimer  = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // `branchId === null` es la vista consolidada del dueño: el backend omite el filtro.
  const scope = useMemo(() => {
    const { start, end } = getBoliviaDayBounds(date);
    return { from: start, to: end, branchId: branchId ?? undefined };
  }, [date, branchId]);
  const refetchInterval = connected ? false : FALLBACK_POLL_MS;

  const openKey = useMemo(() => queryKeys.ordersOpen({ date, branchId }), [date, branchId]);
  const openQuery = useQuery({
    queryKey: openKey,
    queryFn:  () => fetchAll((page, limit) => ordersApi.getAll({ ...scope, state: 'open', page, limit })),
    refetchInterval,
  });

  // Pendientes y en preparación nunca están terminados: con esos filtros no hay nada que pedir.
  const closedEnabled = statusFilter === '' || statusFilter === OrderStatus.DELIVERED;
  const closedListKey = useMemo(
    () => queryKeys.ordersClosed({ date, statusFilter, branchId }),
    [date, statusFilter, branchId],
  );
  const closedQuery = usePagedQuery<OrderDto>({
    listKey:   closedListKey,
    pageSize:  CLOSED_PAGE,
    fetchPage: (page) => ordersApi.getAll({
      ...scope, state: 'closed', page, limit: CLOSED_PAGE,
      ...(statusFilter ? { status: statusFilter as OrderStatus } : {}),
    }),
    enabled: closedEnabled,
    refetchInterval,
  });
  const closedPage = closedQuery.pager.page;

  useEffect(() => {
    if (wasConnectedRef.current === false && connected) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll });
    }
    wasConnectedRef.current = connected;
  }, [connected, queryClient]);

  const reconcileClosed = useCallback(() => {
    clearTimeout(reconcileTimer.current);
    reconcileTimer.current = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ordersClosedAll });
    }, RECONCILE_DELAY_MS);
  }, [queryClient]);
  useEffect(() => () => clearTimeout(reconcileTimer.current), []);

  /**
   * Lleva un pedido creado o cambiado a la lista que le toca. Sirve igual para los eventos del
   * socket y para los cambios hechos en esta pantalla; aplicarlo dos veces no duplica nada.
   */
  const applyOrder = useCallback((order: OrderDto, isNew = false) => {
    if (branchId !== null && order.branchId !== branchId) return;
    if (toBoliviaDateString(new Date(order.createdAt)) !== date) return;

    const closed  = isClosedOrder(order);
    const wasOpen = queryClient.getQueryData<OrderPage>(openKey)?.data.some((o) => o.id === order.id) ?? false;
    queryClient.setQueryData<OrderPage>(openKey, (old) => {
      if (!old) return old;
      const data = closed ? old.data.filter((o) => o.id !== order.id)
        : wasOpen ? old.data.map((o) => (o.id === order.id ? order : o))
        : [order, ...old.data];
      return { data, total: data.length };
    });

    if (!closedEnabled) return;
    const pageKey = [...closedListKey, closedPage];
    const current = queryClient.getQueryData<OrderPage>(pageKey);
    const matches = closed && (!statusFilter || order.status === statusFilter);
    if (current?.data.some((o) => o.id === order.id)) {
      if (matches) {
        queryClient.setQueryData<OrderPage>(pageKey, { ...current, data: current.data.map((o) => (o.id === order.id ? order : o)) });
        return;
      }
    } else if (isNew || wasOpen) {
      if (!matches) return;
      if (current && closedPage === 1) {
        queryClient.setQueryData<OrderPage>(pageKey, insertClosed(current, order, CLOSED_PAGE));
        // Las demás páginas ya vistas se corrieron un lugar: se releen al volver a ellas.
        void queryClient.invalidateQueries({ queryKey: queryKeys.ordersClosedAll, refetchType: 'none' });
        return;
      }
    }
    // Está en otra página, o salió de esta: el servidor dice cómo quedan.
    reconcileClosed();
  }, [branchId, date, statusFilter, closedEnabled, closedListKey, closedPage, openKey, queryClient, reconcileClosed]);

  useSocketEvent<OrderDto>(SOCKET_EVENTS.ORDER_CREATED, (order) => applyOrder(order, true));
  useSocketEvent<OrderDto>(SOCKET_EVENTS.ORDER_UPDATED, (order) => applyOrder(order));

  const { refetch: refetchOpen } = openQuery;
  const { refetch: refetchClosed } = closedQuery;
  const fetchOrders = useCallback(async () => {
    const results = await Promise.all([refetchOpen(), ...(closedEnabled ? [refetchClosed()] : [])]);
    if (results.some((r) => r.isError)) toast.error('Error al cargar pedidos');
  }, [refetchOpen, refetchClosed, closedEnabled]);

  const open = useMemo(() => {
    const sorted = splitOperationOrders(openQuery.data?.data ?? []).open;
    return statusFilter ? sorted.filter((o) => o.status === statusFilter) : sorted;
  }, [openQuery.data, statusFilter]);
  const closed = closedEnabled ? closedQuery.items : [];

  return {
    open,
    closed,
    closedTotal: closedEnabled ? closedQuery.total : 0,
    closedPager: closedQuery.pager,
    /** Están a la vista todos los pedidos del día: se pueden contar sin preguntar al servidor. */
    isWholeDay: statusFilter === '' && pageCount(closedQuery.total, CLOSED_PAGE) === 1,
    loading: openQuery.isPending || closedQuery.loading,
    applyOrder,
    fetchOrders,
  };
}

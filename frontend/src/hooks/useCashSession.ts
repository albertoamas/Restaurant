import { useCallback, useEffect, useRef } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CashSessionDto } from '@pos/shared';
import { SOCKET_EVENTS } from '@pos/shared';
import { cashSessionApi } from '../api/cash-session.api';
import { useSocket, useSocketEvent } from '../context/socket.context';
import { queryKeys } from '../lib/query-keys';

const FALLBACK_POLL_MS = 30_000;
/** Espera tras el último pedido antes de recalcular las ventas en efectivo: agrupa ráfagas. */
const SALES_REFRESH_DEBOUNCE_MS = 2_000;

export function useCashSession(branchId: string | null) {
  const queryClient     = useQueryClient();
  const { connected }   = useSocket();
  const wasConnectedRef = useRef<boolean | null>(null);
  const salesTimer      = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data, isPending: loading, refetch } = useQuery({
    queryKey: branchId ? queryKeys.cashSession(branchId) : ['cashSession', null],
    queryFn:  () => cashSessionApi.getCurrent(branchId!).catch(() => null),
    enabled:         !!branchId,
    staleTime:       0,
    // Adaptive polling — only when socket is down (WebSocket is the primary channel)
    refetchInterval: connected ? false : FALLBACK_POLL_MS,
  });

  const invalidate = useCallback(() => {
    if (branchId) queryClient.invalidateQueries({ queryKey: queryKeys.cashSession(branchId) });
  }, [queryClient, branchId]);

  useSocketEvent(SOCKET_EVENTS.CASH_OPENED, invalidate);
  useSocketEvent(SOCKET_EVENTS.CASH_CLOSED, invalidate);

  // Cada pedido cobrado cambia las ventas en efectivo del turno abierto.
  const invalidateSales = useCallback(() => {
    clearTimeout(salesTimer.current);
    salesTimer.current = setTimeout(invalidate, SALES_REFRESH_DEBOUNCE_MS);
  }, [invalidate]);
  useEffect(() => () => clearTimeout(salesTimer.current), []);
  useSocketEvent(SOCKET_EVENTS.ORDER_CREATED, invalidateSales);
  useSocketEvent(SOCKET_EVENTS.ORDER_UPDATED, invalidateSales);

  // Catch-up on reconnection — refetch to recover events missed while offline
  useEffect(() => {
    // refetch() ignora `enabled`: sin sucursal pediría la caja sin branchId y daría 400.
    if (wasConnectedRef.current === false && connected && branchId) {
      refetch();
    }
    wasConnectedRef.current = connected;
  }, [connected, refetch, branchId]);

  return {
    session: data ?? null,
    loading,
    reload: refetch,
  };
}

/** Cierres por página: los primeros se ven en la página y el resto en "Ver todos". */
export const CLOSINGS_PAGE = 20;

/**
 * Cierres de caja de la sucursal, del más reciente al más antiguo. Solo el dueño (el servidor
 * responde 403 al cajero). Se refresca con `useCashSession`, que invalida todo `cashSession`.
 */
export function useCashClosings(branchId: string | null, enabled: boolean) {
  const query = useInfiniteQuery({
    queryKey: branchId ? queryKeys.cashClosings(branchId) : ['cashSession', null, 'closings'],
    queryFn:  ({ pageParam }) => cashSessionApi.getClosings(branchId!, CLOSINGS_PAGE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < last.total ? loaded : undefined;
    },
    enabled: enabled && !!branchId,
  });
  const closings: CashSessionDto[] = query.data?.pages.flatMap((p) => p.items) ?? [];
  return {
    closings,
    total:       query.data?.pages[0]?.total ?? 0,
    loading:     query.isPending && enabled && !!branchId,
    hasMore:     query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore:    () => { void query.fetchNextPage(); },
  };
}

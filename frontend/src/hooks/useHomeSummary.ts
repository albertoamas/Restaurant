import { useCallback, useEffect, useRef } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { CashSessionStatus, SOCKET_EVENTS } from '@pos/shared';
import type { BranchDto, CashSessionDto, DailySeriesItemDto } from '@pos/shared';
import { cashSessionApi } from '../api/cash-session.api';
import { expensesApi } from '../api/expenses.api';
import { reportsApi } from '../api/reports.api';
import { useSocket, useSocketEvent } from '../context/socket.context';
import { queryKeys } from '../lib/query-keys';
import { eachDay } from '../utils/date';
import { getBoliviaDayBounds } from '../utils/timezone';

const DAYS = 7;
const FALLBACK_POLL_MS = 60_000;
/** Espera tras el último evento antes de volver a consultar: agrupa ráfagas de pedidos. */
const REFRESH_DEBOUNCE_MS = 2_000;

/** Llama a `fn` una sola vez tras una ráfaga de eventos (con la última versión de `fn`). */
function useDebounced(fn: () => void): () => void {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fnRef.current(), REFRESH_DEBOUNCE_MS);
  }, []);
}

/** Primer día de los últimos 7, contando el dado (`YYYY-MM-DD`). */
function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (DAYS - 1));
  return d.toISOString().slice(0, 10);
}

/** El servidor omite los días sin ventas: aquí van en cero para que la semana salga completa. */
export function fillDays(from: string, to: string, series: DailySeriesItemDto[]): DailySeriesItemDto[] {
  const byDay = new Map(series.map((d) => [d.date, d]));
  return eachDay(from, to).map((date) => byDay.get(date) ?? { date, totalSales: 0, orderCount: 0 });
}

/**
 * Ventas de los últimos 7 días (hoy es el último) y gastos de hoy. `branchId` undefined suma
 * todas las sucursales. Se refresca con los eventos de pedidos y gastos.
 */
export function useHomeSummary(day: string, branchId: string | undefined) {
  const queryClient     = useQueryClient();
  const { connected }   = useSocket();
  const wasConnectedRef = useRef<boolean | null>(null);
  const refetchInterval = connected ? false : FALLBACK_POLL_MS;

  const fromDay = weekStart(day);
  const from    = getBoliviaDayBounds(fromDay).start;
  const { start: todayStart, end: to } = getBoliviaDayBounds(day);

  const sales = useQuery({
    queryKey: queryKeys.reportDailySeries(from, to, branchId),
    queryFn:  () => reportsApi.getDailySeries(from, to, branchId),
    staleTime: 0,
    refetchInterval,
  });
  const expenses = useQuery({
    queryKey: queryKeys.reportExpenseSummary(todayStart, to, branchId),
    queryFn:  () => expensesApi.getSummary(todayStart, to, branchId).catch(() => null),
    staleTime: 0,
    refetchInterval,
  });

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.reportDailySeries(from, to, branchId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reportExpenseSummary(todayStart, to, branchId) });
  }, [queryClient, from, todayStart, to, branchId]);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const refreshSoon = useDebounced(refresh);

  // Al reconectar se recupera lo que pasó sin conexión.
  useEffect(() => {
    if (wasConnectedRef.current === false && connected) refreshRef.current();
    wasConnectedRef.current = connected;
  }, [connected]);

  useSocketEvent(SOCKET_EVENTS.ORDER_CREATED, refreshSoon);
  useSocketEvent(SOCKET_EVENTS.ORDER_UPDATED, refreshSoon);
  useSocketEvent(SOCKET_EVENTS.EXPENSE_CREATED, refreshSoon);
  useSocketEvent(SOCKET_EVENTS.EXPENSE_UPDATED, refreshSoon);
  useSocketEvent(SOCKET_EVENTS.EXPENSE_DELETED, refreshSoon);

  return {
    days:     sales.data ? fillDays(fromDay, day, sales.data) : null,
    /** null: no se pudo leer (se muestra "-", no un cero falso). */
    expenses: expenses.data?.total ?? null,
    loading:  sales.isPending || expenses.isPending,
    failed:   sales.isError,
    reload:   refresh,
  };
}

export interface BranchCash {
  branch: BranchDto;
  loading: boolean;
  failed: boolean;
  /** Turno abierto ahora. */
  open: CashSessionDto | null;
  /** Último cierre, si no hay turno abierto. */
  lastClosing: CashSessionDto | null;
}

/** Cómo está la caja de cada sucursal: abierta desde cuándo, o cómo fue el último cierre. */
export function useBranchesCash(branches: BranchDto[], enabled: boolean): BranchCash[] {
  const queryClient     = useQueryClient();
  const { connected }   = useSocket();
  const refetchInterval = connected ? false : FALLBACK_POLL_MS;

  const results = useQueries({
    queries: branches.map((branch) => ({
      queryKey: queryKeys.cashSessionHome(branch.id),
      queryFn:  async () => {
        const current = await cashSessionApi.getCurrent(branch.id);
        if (current?.status === CashSessionStatus.OPEN) return { open: current, lastClosing: null };
        const { items } = await cashSessionApi.getClosings(branch.id, 1, 0);
        return { open: null, lastClosing: items[0] ?? null };
      },
      enabled,
      staleTime: 0,
      refetchInterval,
    })),
  });

  const refresh = useCallback((session: CashSessionDto) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.cashSessionHome(session.branchId) });
  }, [queryClient]);
  useSocketEvent<CashSessionDto>(SOCKET_EVENTS.CASH_OPENED, refresh);
  useSocketEvent<CashSessionDto>(SOCKET_EVENTS.CASH_CLOSED, refresh);

  // Una venta en efectivo cambia lo que debería haber en caja.
  const refreshAll = useCallback(() => {
    branches.forEach((b) => void queryClient.invalidateQueries({ queryKey: queryKeys.cashSessionHome(b.id) }));
  }, [queryClient, branches]);
  const refreshAllSoon = useDebounced(refreshAll);
  useSocketEvent(SOCKET_EVENTS.ORDER_CREATED, refreshAllSoon);
  useSocketEvent(SOCKET_EVENTS.ORDER_UPDATED, refreshAllSoon);

  const wasConnectedRef = useRef<boolean | null>(null);
  const refreshAllRef = useRef(refreshAll);
  refreshAllRef.current = refreshAll;
  useEffect(() => {
    if (wasConnectedRef.current === false && connected) refreshAllRef.current();
    wasConnectedRef.current = connected;
  }, [connected]);

  return branches.map((branch, i) => ({
    branch,
    loading:     results[i].isPending,
    failed:      results[i].isError,
    open:        results[i].data?.open ?? null,
    lastClosing: results[i].data?.lastClosing ?? null,
  }));
}

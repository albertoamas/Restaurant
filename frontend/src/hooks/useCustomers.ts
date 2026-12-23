import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CustomerStatsDto } from '@pos/shared';
import { SOCKET_EVENTS } from '@pos/shared';
import { customersApi } from '../api/customers.api';
import { useSocketEvent } from '../context/socket.context';
import { queryKeys } from '../lib/query-keys';
import { usePagedQuery } from './usePagedQuery';

const PAGE_SIZE = 25;

export type CustomerSortBy  = 'name' | 'totalSpent' | 'purchaseCount';
export type CustomerSortDir = 'asc' | 'desc';
type SortBy  = CustomerSortBy;
type SortDir = CustomerSortDir;

export function useCustomers(initialQ = '', dateFrom?: string, dateTo?: string) {
  const queryClient = useQueryClient();

  const [q, setQ]                = useState(initialQ);
  const [sortBy, setSortByState] = useState<SortBy>('name');
  const [sortDir, setSortDirState] = useState<SortDir>('asc');

  const { items, loading, pager, refetch } = usePagedQuery<CustomerStatsDto>({
    listKey:   queryKeys.customers({ q, sortBy, sortDir, dateFrom, dateTo }),
    pageSize:  PAGE_SIZE,
    fetchPage: (page) => customersApi.getAll({ q: q || undefined, page, limit: PAGE_SIZE, sortBy, sortDir, dateFrom, dateTo }),
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.customersAll });
  }, [queryClient]);

  useSocketEvent(SOCKET_EVENTS.CUSTOMER_CREATED, invalidate);
  useSocketEvent(SOCKET_EVENTS.CUSTOMER_UPDATED, invalidate);
  useSocketEvent(SOCKET_EVENTS.CUSTOMER_DELETED, invalidate);

  function setSort(col: SortBy)   {
    if (col === sortBy) {
      setSortDirState((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortByState(col);
      setSortDirState('asc');
    }
  }

  /** Orden explícito (el selector "Ordenar por"): no alterna como el encabezado de la tabla. */
  function setSortTo(by: SortBy, dir: SortDir) { setSortByState(by); setSortDirState(dir); }

  return {
    customers: items,
    loading,
    pager,
    q,       setQ,
    sortBy,  sortDir,    setSort, setSortTo,
    reload:  refetch,
  };
}

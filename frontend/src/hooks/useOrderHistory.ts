import type { OrderDto, OrderStatus } from '@pos/shared';
import { ordersApi } from '../api/orders.api';
import { getBoliviaDayBounds } from '../utils/timezone';
import { queryKeys } from '../lib/query-keys';
import { usePagedQuery } from './usePagedQuery';

const PAGE_SIZE = 25;

/** Historial de pedidos por páginas, con los filtros aplicados en el servidor. */
export function useOrderHistory(params: {
  fromDate: string;
  toDate:   string;
  q:        string;
  status:   string;
  branchId: string | null;
}) {
  const { fromDate, toDate, q, status, branchId } = params;
  const { start: utcFrom } = getBoliviaDayBounds(fromDate);
  const { end:   utcTo   } = getBoliviaDayBounds(toDate);

  const { items, loading, pager } = usePagedQuery<OrderDto>({
    listKey:   queryKeys.orderHistory({ from: utcFrom, to: utcTo, q, status, branchId }),
    pageSize:  PAGE_SIZE,
    fetchPage: (page) => ordersApi.getAll({
      from:     utcFrom,
      to:       utcTo,
      q:        q || undefined,
      status:   (status as OrderStatus) || undefined,
      // `null` es el consolidado del dueño: el backend omite el filtro de sucursal.
      branchId: branchId ?? undefined,
      limit:    PAGE_SIZE,
      page,
    }),
  });
  return { orders: items, loading, pager };
}

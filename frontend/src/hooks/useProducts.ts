import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProductDto } from '@pos/shared';
import { SOCKET_EVENTS } from '@pos/shared';
import { productsApi } from '../api/products.api';
import { useSocketEvent } from '../context/socket.context';
import { fetchAll } from '../lib/fetch-all';
import { queryKeys } from '../lib/query-keys';
import { usePagedQuery } from './usePagedQuery';

const PAGE_SIZE = 25;
const NO_PRODUCTS: ProductDto[] = [];

function useProductEventsSync() {
  const queryClient = useQueryClient();
  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.productsAll });
  }, [queryClient]);
  useSocketEvent(SOCKET_EVENTS.PRODUCT_CREATED, invalidate);
  useSocketEvent(SOCKET_EVENTS.PRODUCT_UPDATED, invalidate);
}

/** Todos los productos activos, sin tope: lo que se puede vender. La búsqueda se hace en memoria. */
export function useActiveProducts() {
  useProductEventsSync();
  const { data } = useQuery({
    queryKey: queryKeys.productsActive,
    queryFn:  () => fetchAll((page, limit) => productsApi.getAll({ page, limit })),
  });
  return { products: data?.data ?? NO_PRODUCTS };
}

/** Administración de productos: activos e inactivos, por páginas y con los filtros en el servidor. */
export function useProducts() {
  useProductEventsSync();
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);

  const { items, loading, pager, refetch } = usePagedQuery<ProductDto>({
    listKey:   queryKeys.productsList({ q, categoryId }),
    pageSize:  PAGE_SIZE,
    fetchPage: (page) => productsApi.getAll({ includeInactive: true, q: q || undefined, categoryId, page, limit: PAGE_SIZE }),
  });

  return { products: items, loading, pager, reload: refetch, q, setQ, categoryId, setCategoryId };
}

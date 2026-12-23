import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import toast from 'react-hot-toast';

/** Lo que necesita el control de páginas (`ui/Paged`). */
export interface Pager {
  page: number;
  pageSize: number;
  total: number;
  setPage: (page: number) => void;
  /** Se está trayendo otra página: mientras tanto se sigue viendo la anterior. */
  turning: boolean;
}

export const pageCount = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize));

/**
 * Página elegida de una lista. `listKey` identifica la lista (filtros, búsqueda, sucursal): cuando
 * cambia, se vuelve a la página 1 en el mismo render, sin pedir antes una página que no existe.
 */
function usePageOf(listKey: string): [number, (page: number) => void] {
  const [chosen, setChosen] = useState({ listKey, page: 1 });
  const setPage = useCallback((page: number) => setChosen({ listKey, page }), [listKey]);
  return [chosen.listKey === listKey ? chosen.page : 1, setPage];
}

/**
 * Lista del servidor por páginas. La clave de la consulta es `[...listKey, page]`, así que invalidar
 * por el prefijo de `listKey` refresca la página que se está viendo.
 */
export function usePagedQuery<T>({ listKey, pageSize, fetchPage, enabled = true, refetchInterval = false }: {
  listKey: QueryKey;
  pageSize: number;
  fetchPage: (page: number) => Promise<{ data: T[]; total: number }>;
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  const id = JSON.stringify(listKey);
  const [page, setPage] = usePageOf(id);
  /** Última página que cargó bien: a ella se vuelve si la siguiente falla. */
  const loaded = useRef({ id, page: 1 });

  const query = useQuery({
    queryKey: [...listKey, page],
    queryFn:  () => fetchPage(page),
    enabled,
    refetchInterval,
    // La página anterior queda a la vista mientras llega la nueva, solo si es de la misma lista.
    placeholderData: (previous, previousQuery) =>
      previousQuery && JSON.stringify(previousQuery.queryKey.slice(0, -1)) === id ? previous : undefined,
  });
  const { data, isPlaceholderData, isPending, isError, refetch } = query;

  useEffect(() => {
    if (!data || isPlaceholderData) return;
    loaded.current = { id, page };
    // La lista se achicó (se borró o cambió algo) y esta página ya no existe.
    const last = pageCount(data.total, pageSize);
    if (page > last) setPage(last);
  }, [data, isPlaceholderData, id, page, pageSize, setPage]);

  useEffect(() => {
    if (!isError || data || page === 1) return;
    toast.error('No se pudo cargar la página');
    setPage(loaded.current.id === id ? loaded.current.page : 1);
  }, [isError, data, id, page, setPage]);

  const total = data?.total ?? 0;
  const pager: Pager = { page, pageSize, total, setPage, turning: isPlaceholderData };
  return { items: data?.data ?? [], total, loading: isPending && enabled, pager, refetch };
}

/** Páginas de una lista que ya está completa en memoria. */
export function useLocalPages<T>(items: T[], pageSize: number, listKey: string): { visible: T[]; pager: Pager } {
  const [chosen, setPage] = usePageOf(listKey);
  const page = Math.min(chosen, pageCount(items.length, pageSize));
  return {
    visible: items.slice((page - 1) * pageSize, page * pageSize),
    pager: { page, pageSize, total: items.length, setPage, turning: false },
  };
}

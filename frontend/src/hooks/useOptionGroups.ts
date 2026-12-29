import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { OptionGroupDto } from '@pos/shared';
import { SOCKET_EVENTS } from '@pos/shared';
import { optionGroupsApi } from '../api/option-groups.api';
import { useSocketEvent } from '../context/socket.context';
import { queryKeys } from '../lib/query-keys';

const NONE: OptionGroupDto[] = [];

/** Listas de opciones del negocio (sabores, salsas), con las apagadas. */
export function useOptionGroups() {
  const queryClient = useQueryClient();
  const { data, isPending: loading, isSuccess: loaded } = useQuery({
    queryKey: queryKeys.optionGroups,
    queryFn:  () => optionGroupsApi.getAll(),
  });

  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.optionGroups });
    // Al borrar una lista, los productos dejan de pedirla.
    void queryClient.invalidateQueries({ queryKey: queryKeys.productsAll });
  }, [queryClient]);
  useSocketEvent(SOCKET_EVENTS.OPTION_GROUPS_CHANGED, reload);

  return { groups: data ?? NONE, loading, loaded, reload };
}

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { BranchDto } from '@pos/shared';
import { branchesApi } from '../api/branches.api';
import { queryKeys } from '../lib/query-keys';

export function useBranches(enabled = true) {
  const { data: branches = [] as BranchDto[], isPending: loading, isSuccess: loaded, isError, refetch } = useQuery({
    queryKey: queryKeys.branches,
    queryFn:  () => branchesApi.getAll(),
    enabled,
  });
  // `loaded` y no `!loading`: si la consulta falla, la lista vacía no quiere decir que no haya sucursales.
  return { branches, loading, loaded, failed: isError, reload: refetch };
}

/**
 * Resuelve `branchId` → nombre de sucursal para las vistas consolidadas.
 * Devuelve `null` si la sucursal ya no existe, para que la UI pueda omitir
 * la etiqueta en lugar de mostrar un uuid.
 */
export function useBranchNames() {
  const { branches } = useBranches();
  const byId = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );
  return useMemo(
    () => ({ branchName: (id: string | null | undefined) => (id ? byId.get(id) ?? null : null) }),
    [byId],
  );
}

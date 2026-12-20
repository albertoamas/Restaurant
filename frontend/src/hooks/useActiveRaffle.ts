import { useQuery } from '@tanstack/react-query';
import { rafflesApi } from '../api/raffles.api';
import { queryKeys } from '../lib/query-keys';
import { useSettingsStore } from '../store/settings.store';

/**
 * Si hay un sorteo activo, para el aviso del campo Cliente. Se relee cada vez que se abre el cobro
 * (`staleTime` 0): los eventos de sorteos solo llegan al dueño, el cajero no los recibe.
 */
export function useActiveRaffle(enabled: boolean): boolean {
  const rafflesEnabled = useSettingsStore((s) => s.rafflesEnabled);
  const { data } = useQuery({
    queryKey: queryKeys.rafflesActive,
    queryFn:  rafflesApi.hasActive,
    enabled:  enabled && rafflesEnabled,
    staleTime: 0,
  });
  return rafflesEnabled && data === true;
}

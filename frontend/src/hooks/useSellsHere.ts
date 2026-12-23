import { useAuth } from '../context/auth.context';
import { useSettingsStore } from '../store/settings.store';

/**
 * ¿Se vende en este dispositivo? Solo el dueño puede apagarlo (Configuración, "Vendo en este
 * dispositivo") para usar la app como consulta; un cajero siempre vende, aunque comparta el equipo.
 */
export function useSellsHere(): boolean {
  const { user } = useAuth();
  const sellsHere = useSettingsStore((s) => s.sellsHere);
  return user?.role !== 'OWNER' || sellsHere;
}

import type { RaffleStatus } from '@pos/shared';
import { TONE, type Tone } from '../ui/tone';

/**
 * Un tono por estado del sorteo: activo (se emiten tickets) verde, cerrado ámbar, sorteando
 * bermellón de la marca y sorteado neutro (terminado). Colores del mapa único `ui/tone.ts`.
 */
const cfg = (label: string, tone: Tone) => ({ label, badge: TONE[tone].badge, strip: TONE[tone].strip, dot: TONE[tone].dot });

export const STATUS_CONFIG: Record<RaffleStatus, { label: string; badge: string; strip: string; dot: string }> = {
  ACTIVE:  cfg('Activo', 'success'),
  CLOSED:  cfg('Cerrado', 'warning'),
  DRAWING: cfg('Sorteando', 'brand'),
  DRAWN:   cfg('Terminado', 'neutral'),
};

export function StatusBadge({ status }: { status: RaffleStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.CLOSED;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap ${cfg.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

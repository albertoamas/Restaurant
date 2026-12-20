import { useState } from 'react';
import type { RafflePrizeDto, RaffleWinnerDto } from '@pos/shared';
import { Button } from '../ui/Button';
import { TONE } from '../ui/tone';
import type { BusinessInfo } from '../../utils/raffle-certificate';
import { positionLabel } from '../../utils/raffle-utils';
import { printWinnerCertificate } from '../../utils/raffle-certificate';

/** Primer lugar en oro de la marca; los demás neutros. */
function Place({ position }: { position: number }) {
  const first = position === 1;
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-label font-bold tabular-nums ${
      first ? 'border-warning-line bg-warning-soft text-warning-text' : 'border-line bg-surface-2 text-soft'
    }`}>
      {position}°
    </span>
  );
}

/** Los ganadores anulados de un lugar: una línea que se abre, para no competir con el ganador real. */
function Voided({ voided }: { voided: RaffleWinnerDto[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1 text-caption text-muted">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="underline decoration-line-strong underline-offset-2 hover:text-main">
        {voided.length === 1 ? '1 anulado' : `${voided.length} anulados`}
      </button>
      {open && voided.map((v) => (
        <p key={v.id} className="mt-1">
          {v.customer.name}, ticket #{v.ticketNumber}{v.voidReason ? `: ${v.voidReason}` : ''}.
        </p>
      ))}
    </div>
  );
}

interface Props {
  prizes:     RafflePrizeDto[];
  winners:    RaffleWinnerDto[];
  raffleName: string;
  /** El lugar que toca sacar ahora (solo con el sorteo cerrado o sorteando). */
  nextPosition: number | null;
  canVoid:    boolean;
  /** Pide confirmación para anular un ganador (la ventana vive en la página). */
  onVoid:     (winner: RaffleWinnerDto) => void;
  business:   BusinessInfo;
}

/** Cada lugar con su premio y, si ya salió, su ganador, con su certificado. */
export function PrizesSection({ prizes, winners, raffleName, nextPosition, canVoid, onVoid, business }: Props) {
  if (prizes.length === 0) return null;

  return (
    <ul className="divide-y divide-line border-t border-line">
      {[...prizes].sort((a, b) => a.position - b.position).map((p) => {
        const winner = winners.find((w) => w.position === p.position && !w.voided);
        const voided = winners.filter((w) => w.position === p.position && w.voided);
        return (
          <li key={p.position} className="flex items-start gap-3 px-4 py-3 sm:px-5">
            <Place position={p.position} />
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-main">{p.prizeDescription}</p>
              {winner ? (
                <p className="text-label text-main">
                  Ganó <span className="font-semibold">{winner.customer.name}</span>
                  <span className="text-muted"> con el ticket #{winner.ticketNumber}</span>
                </p>
              ) : p.position === nextPosition ? (
                <p className={`text-label font-semibold ${TONE.brand.text}`}>Es el que toca sacar ahora</p>
              ) : (
                <p className="text-label text-muted">Sin sortear</p>
              )}
              {voided.length > 0 && <Voided voided={voided} />}
              {winner && canVoid && (
                <button type="button" onClick={() => onVoid(winner)} className="mt-1 text-caption text-muted underline decoration-line-strong underline-offset-2 hover:text-main">
                  Anular ganador
                </button>
              )}
            </div>
            {winner && (
              <Button size="sm" variant="secondary" onClick={() => printWinnerCertificate(winner, raffleName, business)}
                aria-label={`Imprimir certificado del ${positionLabel(p.position)}`}>
                Certificado
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

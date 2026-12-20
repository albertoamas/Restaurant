import type { RaffleDto, RaffleStatus } from '@pos/shared';
import { Icon } from '../ui/Icon';
import { STATUS_CONFIG, StatusBadge } from './StatusBadge';
import { TONE } from '../ui/tone';
import { joinList, positionLabel } from '../../utils/raffle-utils';

/** Cómo se gana un ticket, en una frase. */
export function ticketRule(raffle: Pick<RaffleDto, 'ticketMode' | 'spendingThreshold' | 'productName' | 'categories'>): string {
  switch (raffle.ticketMode) {
    case 'SPENDING_THRESHOLD':
      return `Un ticket cada Bs ${raffle.spendingThreshold} de consumo`;
    case 'CATEGORY_MATCH':
      return `Un ticket por cada unidad de ${joinList(raffle.categories.map((c) => c.name))}`;
    case 'PRODUCT_MATCH':
      return `Un ticket por cada ${raffle.productName ?? 'producto del sorteo'}`;
  }
}

/** Cómo se gana, en pocas palabras, para la tarjeta: "1 cada Bs 150 de consumo". */
export function shortTicketRule(raffle: Pick<RaffleDto, 'ticketMode' | 'spendingThreshold' | 'productName' | 'categories'>): string {
  switch (raffle.ticketMode) {
    case 'SPENDING_THRESHOLD':
      return `1 cada Bs ${raffle.spendingThreshold} de consumo`;
    case 'CATEGORY_MATCH':
      return `1 por unidad de ${joinList(raffle.categories.map((c) => c.name))}`;
    case 'PRODUCT_MATCH':
      return `1 por cada ${raffle.productName ?? 'producto del sorteo'}`;
  }
}

/** Lo que toca hacer con el sorteo, en un recuadro: es el dato que hace entrar a la tarjeta. */
function NextStep({ raffle }: { raffle: RaffleDto }) {
  const pending = raffle.pendingPrintCount;
  const box = 'mt-3 flex items-center gap-2 rounded-control px-3 py-2 text-label font-semibold';
  if (pending > 0) {
    return (
      <p className={`${box} ${TONE.warning.badge}`}>
        <Icon name="print" size={16} className="shrink-0" />
        {pending === 1 ? '1 ticket sin imprimir' : `${pending} tickets sin imprimir`}
      </p>
    );
  }
  if (raffle.status !== 'ACTIVE' && raffle.nextPositionToDraw !== null) {
    return <p className={`${box} ${TONE.brand.badge}`}>Listo para sacar el {positionLabel(raffle.nextPositionToDraw)}</p>;
  }
  return (
    <p className={`${box} bg-surface-2 text-soft`}>
      {raffle.ticketCount === 0 ? 'Esperando los primeros tickets' : 'Todo en el ánfora. Juntando tickets'}
    </p>
  );
}

export function RaffleCard({ raffle, onClick }: { raffle: RaffleDto; onClick: () => void }) {
  const prizes = [...raffle.prizes].sort((a, b) => a.position - b.position);
  const winners = raffle.winners.filter((w) => !w.voided).sort((a, b) => a.position - b.position);
  const done = raffle.status === 'DRAWN';
  const lastDrawn = winners.map((w) => w.drawnAt).sort().pop();
  const more = prizes.length - 1;
  const cfg = STATUS_CONFIG[raffle.status as RaffleStatus] ?? STATUS_CONFIG.CLOSED;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Ver sorteo ${raffle.name}`}
      className={`flex h-full w-full flex-col rounded-card border border-l-4 border-line ${cfg.strip} bg-surface-card p-4 text-left shadow-raised transition-shadow hover:shadow-floating focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-heading font-semibold leading-snug text-main line-clamp-2">{raffle.name}</h2>
        <StatusBadge status={raffle.status as RaffleStatus} />
      </div>

      {prizes[0] && (
        <p className="mt-2 flex items-start gap-2 text-body font-semibold text-main">
          <Icon name="gift" size={16} className={`mt-1 shrink-0 ${TONE.brand.text}`} />
          <span className="min-w-0">
            {prizes[0].prizeDescription}
            {more > 0 && <span className="font-normal text-muted"> y {more === 1 ? '1 premio más' : `${more} premios más`}</span>}
          </span>
        </p>
      )}
      <p className="mt-1 flex items-start gap-2 text-label text-soft">
        <Icon name="ticket" size={16} className="mt-0.5 shrink-0 text-muted" />
        <span className="min-w-0">{shortTicketRule(raffle)}</span>
      </p>

      {done ? (
        winners.length > 0 && (
          <ul className="mt-3 space-y-0.5">
            {winners.map((w) => (
              <li key={w.id} className="flex items-baseline gap-2 text-label">
                <span className="w-16 shrink-0 text-muted">{positionLabel(w.position)}</span>
                <span className="min-w-0 truncate font-semibold text-main">{w.customer.name}</span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <NextStep raffle={raffle} />
      )}

      {/* Empuja el pie al fondo: las tarjetas de una fila quedan parejas. */}
      <div className="min-h-3 flex-1" />
      <p className="text-label text-muted tabular-nums">
        {raffle.ticketCount === 1 ? '1 ticket' : `${raffle.ticketCount} tickets`}
        {done && lastDrawn && `. Sorteado el ${new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'long', timeZone: 'America/La_Paz' }).format(new Date(lastDrawn))}`}
      </p>
    </button>
  );
}

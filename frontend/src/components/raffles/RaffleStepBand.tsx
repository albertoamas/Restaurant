import type { RaffleStatus } from '@pos/shared';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { TONE } from '../ui/tone';
import { positionLabel } from '../../utils/raffle-utils';

const STEPS = ['Juntar tickets', 'Cerrar', 'Sacar ganadores', 'Terminado'];

/** En qué paso está el sorteo: ACTIVE junta tickets; CLOSED y DRAWING sacan ganadores; DRAWN terminó. */
const stepOf = (status: RaffleStatus) => (status === 'ACTIVE' ? 0 : status === 'DRAWN' ? 3 : 2);

interface Props {
  status: RaffleStatus;
  /** Tickets sin imprimir para el ánfora. */
  pending: number;
  ticketCount: number;
  nextPosition: number | null;
  nextPrize?: string;
  /** Fecha del último ganador registrado, para un sorteo terminado. */
  finishedOn?: string;
  busy: string | null;
  onPrintPending: () => void;
  onClose: () => void;
  onReopen: () => void;
  onRegister: () => void;
  onExport?: () => void;
}

/**
 * Los cuatro pasos del sorteo y el que toca ahora, con su botón: imprimir lo que falta y cerrar,
 * sacar el lugar que sigue, o descargar el registro al terminar.
 */
export function RaffleStepBand(p: Props) {
  const step = stepOf(p.status);
  const printBtn = p.pending > 0 && (
    <Button onClick={p.onPrintPending} loading={p.busy === 'print'} disabled={!!p.busy}>
      <Icon name="print" size={18} />
      Imprimir {p.pending === 1 ? 'el pendiente' : `${p.pending} pendientes`}
    </Button>
  );

  let title: string;
  let detail: string | undefined;
  let actions: React.ReactNode;
  if (p.status === 'ACTIVE') {
    if (p.pending > 0) {
      title  = p.pending === 1 ? 'Falta 1 tira para el ánfora' : `Faltan ${p.pending} tiras para el ánfora`;
    } else {
      title  = p.ticketCount > 0 ? 'Todo en el ánfora' : 'Esperando los primeros tickets';
    }
    actions = (
      <>
        <Button variant={p.pending > 0 ? 'secondary' : 'primary'} onClick={p.onClose} loading={p.busy === 'close'} disabled={!!p.busy}>
          Cerrar el sorteo
        </Button>
        {printBtn}
      </>
    );
  } else if (p.status === 'DRAWN') {
    title  = p.finishedOn ? `Terminado el ${p.finishedOn}` : 'Terminado';
    actions = p.onExport && (
      <Button variant="secondary" onClick={p.onExport}>
        <Icon name="download" size={18} />
        Descargar registro
      </Button>
    );
  } else {
    const place = p.nextPosition !== null ? positionLabel(p.nextPosition) : '';
    title  = p.pending > 0
      ? `Imprime ${p.pending === 1 ? 'el ticket que falta' : `los ${p.pending} tickets que faltan`} antes de sortear`
      : `Saca un ticket del ánfora para el ${place}`;
    detail = p.nextPrize && p.pending === 0 ? `Premio: ${p.nextPrize}` : undefined;
    actions = (
      <>
        {p.status === 'CLOSED' && (
          <Button variant="secondary" onClick={p.onReopen} loading={p.busy === 'reopen'} disabled={!!p.busy}>Reabrir</Button>
        )}
        {printBtn}
        {p.nextPosition !== null && (
          <Button variant={p.pending > 0 ? 'secondary' : 'primary'} onClick={p.onRegister} disabled={!!p.busy || p.ticketCount === 0}>
            <Icon name="star" size={18} />
            Registrar el {place}
          </Button>
        )}
      </>
    );
  }

  return (
    <section aria-label="Paso del sorteo" className="mb-3 grid gap-4 rounded-card border border-line bg-surface-card p-4 shadow-raised sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div>
        <ol className="mb-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-label">
          {STEPS.map((name, i) => {
            const done = i < step || p.status === 'DRAWN';
            const now  = !done && i === step;
            return (
              <li key={name} aria-current={now ? 'step' : undefined} className={`flex items-center gap-2 ${now ? 'font-semibold text-main' : 'text-muted'}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-caption font-bold ${
                  done ? 'border-main bg-ink text-on-ink' : now ? TONE.brand.badge : 'border-line-strong'
                }`}>
                  {done ? <Icon name="check" size={13} /> : i + 1}
                </span>
                {name}
              </li>
            );
          })}
        </ol>
        <p className="text-heading font-semibold text-main">{title}</p>
        {detail && <p className="text-label text-soft">{detail}</p>}
      </div>
      {actions && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap lg:justify-end [&>button]:w-full sm:[&>button]:w-auto">
          {actions}
        </div>
      )}
    </section>
  );
}

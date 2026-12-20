import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Input } from '../ui/Input';
import type { DetailRaffle } from './types';
import { positionLabel } from '../../utils/raffle-utils';
import { rafflesApi } from '../../api/raffles.api';
import { handleApiError } from '../../utils/api-error';
import { printRaffleSummary, printRaffleTickets, type RaffleTicketPrintSettings } from '../../utils/print';

/** Clientes por página: con cientos de tickets, la lista sigue siendo recorrible. */
const PAGE = 30;

interface Ticket { id: string; number: number; printed: boolean; winnerPosition?: number }

interface Participant {
  customerId: string;
  name: string;
  phone: string | null;
  tickets: Ticket[];
  /** Solo en sorteos por monto: lo consumido que todavía no llega al próximo ticket. */
  progress?: number;
  winnerPositions: number[];
}

type SetPrinted = (ticketIds: string[], printed: boolean) => Promise<void>;

const numClass = (t: Ticket, selected: boolean) => [
  'h-9 rounded-control border text-label font-semibold tabular-nums transition-colors',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
  t.winnerPosition !== undefined
    ? 'border-warning bg-warning text-on-warning'
    : t.printed
      ? 'border-line bg-surface-card text-main hover:border-line-strong'
      : 'border-dashed border-warning bg-warning-soft text-warning-text',
  selected ? 'ring-2 ring-primary-500/60' : '',
].join(' ');

function ParticipantRow({ p, threshold, raffleName, printSettings, onSetPrinted }: {
  p: Participant;
  /** Monto por ticket; null si el sorteo no es por monto o ya no está activo. */
  threshold: number | null;
  raffleName: string;
  printSettings: RaffleTicketPrintSettings;
  onSetPrinted: SetPrinted;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const pending = p.tickets.filter((t) => !t.printed);
  const isWinner = p.winnerPositions.length > 0;

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try { await action(); } finally { setBusy(null); }
  };

  /** Imprime las tiras para el ánfora y marca como impresas las que todavía no lo estaban. */
  const printSlips = async (tickets: Ticket[]) => {
    printRaffleTickets(tickets.map((t) => ({ ticketNumber: t.number, customerName: p.name })), raffleName, printSettings);
    const unprinted = tickets.filter((t) => !t.printed).map((t) => t.id);
    if (unprinted.length > 0) await onSetPrinted(unprinted, true);
  };

  /** Papel único para el cliente con todos sus números: puede reimprimirse sin marcar nada. */
  const printSummary = () => printRaffleSummary({
    customerName: p.name,
    raffleName,
    ticketNumbers: p.tickets.map((t) => t.number),
    remainingForNext: threshold !== null && p.progress !== undefined ? threshold - p.progress : undefined,
  }, printSettings);

  const count = p.tickets.length === 1 ? '1 ticket' : `${p.tickets.length} tickets`;

  return (
    <li className={isWinner ? 'bg-warning-soft/60' : ''}>
      <button
        type="button"
        onClick={() => { setOpen((o) => !o); setSelected(null); }}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2 sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 truncate text-body font-semibold text-main">{p.name}</p>
            {p.winnerPositions.map((pos) => <Badge key={pos} variant="warning">{positionLabel(pos)}</Badge>)}
          </div>
          <p className="mt-0.5 text-caption text-muted">
            {p.phone && `${p.phone}. `}
            {p.tickets.length === 0
              ? 'Todavía sin tickets'
              : <>{count}. {pending.length === 0
                  ? 'Todo en el ánfora'
                  : <span className="font-semibold text-warning-text">{pending.length} sin imprimir</span>}</>}
          </p>
          {threshold !== null && p.progress !== undefined && (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-soft" style={{ width: `${Math.min(100, (p.progress / threshold) * 100)}%` }} />
              </div>
              <span className="shrink-0 text-caption text-muted tabular-nums">Bs {p.progress.toFixed(0)} de {threshold} para el próximo</span>
            </div>
          )}
        </div>
        <Icon name="chevron-down" size={16} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-line bg-surface-2/60 px-4 py-3 sm:px-5">
          {p.tickets.length === 0 ? (
            <p className="text-label text-soft">Todavía no completó un ticket.</p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                {pending.length > 0 && (
                  <Button size="sm" loading={busy === 'pending'} onClick={() => run('pending', () => printSlips(pending))}>
                    <Icon name="print" size={16} />
                    Imprimir {pending.length === 1 ? 'el pendiente' : `${pending.length} pendientes`}
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={printSummary}>
                  <Icon name="print" size={16} />
                  Resumen para el cliente
                </Button>
              </div>

              <ul className="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1.5" aria-label={`Tickets de ${p.name}`}>
                {p.tickets.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(selected?.id === t.id ? null : t)}
                      aria-pressed={selected?.id === t.id}
                      aria-label={`Ticket ${t.number}: ${t.winnerPosition !== undefined ? `ganó el ${positionLabel(t.winnerPosition)}` : t.printed ? 'en el ánfora' : 'sin imprimir'}`}
                      className={`w-full ${numClass(t, selected?.id === t.id)}`}
                    >
                      {t.number}
                    </button>
                  </li>
                ))}
              </ul>

              {selected ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-line bg-surface-card px-3 py-2">
                  <p className="mr-auto text-label text-main">
                    <span className="font-semibold tabular-nums">Ticket #{selected.number}</span>
                    <span className="text-soft">
                      {selected.winnerPosition !== undefined
                        ? `: ganó el ${positionLabel(selected.winnerPosition)}`
                        : selected.printed ? ': en el ánfora' : ': sin imprimir'}
                    </span>
                  </p>
                  <Button size="sm" variant="secondary" loading={busy === `print-${selected.id}`}
                    onClick={() => run(`print-${selected.id}`, async () => { await printSlips([selected]); setSelected(null); })}>
                    <Icon name="print" size={14} />
                    {selected.printed ? 'Reimprimir' : 'Imprimir'}
                  </Button>
                  {selected.printed && selected.winnerPosition === undefined && (
                    <Button size="sm" variant="ghost" loading={busy === `undo-${selected.id}`}
                      onClick={() => run(`undo-${selected.id}`, async () => { await onSetPrinted([selected.id], false); setSelected(null); })}>
                      Volver a pendientes
                    </Button>
                  )}
                </div>
              ) : (
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] border border-line-strong bg-surface-card" />En el ánfora</span>
                  {pending.length > 0 && (
                    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] border border-dashed border-warning bg-warning-soft" />Sin imprimir</span>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Participantes del sorteo agrupados por cliente: cuántos tickets tiene cada uno y cuántos faltan
 * imprimir; al tocarlo, sus números en una grilla para imprimir o corregir. El resumen es el papel
 * que se lleva el cliente. Imprimir todos los pendientes del sorteo está arriba, en el paso actual.
 */
export function ParticipantsList({ raffle, printSettings = { businessName: '' }, onPrintChanged }: {
  raffle: DetailRaffle;
  printSettings?: RaffleTicketPrintSettings;
  /** Se llama tras marcar o desmarcar tickets como impresos, para releer el sorteo. */
  onPrintChanged: () => void;
}) {
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE);
  const isSpending = raffle.ticketMode === 'SPENDING_THRESHOLD';
  // "Para el próximo" solo tiene sentido mientras el sorteo sigue juntando tickets.
  const threshold = isSpending && raffle.status === 'ACTIVE' ? (raffle.spendingThreshold ?? 1) : null;

  const participants = useMemo(() => {
    const winners = raffle.winners.filter((w) => !w.voided);
    const winnerByTicket = new Map(winners.map((w) => [w.ticketId, w.position]));
    const byCustomer = new Map<string, Participant>();
    const get = (c: { id: string; name: string; phone: string | null }) => {
      let p = byCustomer.get(c.id);
      if (!p) { p = { customerId: c.id, name: c.name, phone: c.phone, tickets: [], winnerPositions: [] }; byCustomer.set(c.id, p); }
      return p;
    };
    for (const s of raffle.spendings ?? []) {
      get(s.customer).progress = threshold ? s.totalSpent % threshold : undefined;
    }
    for (const t of raffle.tickets) {
      const pos = winnerByTicket.get(t.id);
      get(t.customer).tickets.push({ id: t.id, number: t.ticketNumber, printed: t.printedAt !== null, winnerPosition: pos });
      if (pos !== undefined) get(t.customer).winnerPositions.push(pos);
    }
    return [...byCustomer.values()]
      .map((p) => ({ ...p, tickets: p.tickets.sort((a, b) => a.number - b.number), winnerPositions: p.winnerPositions.sort((a, b) => a - b) }))
      // Ganadores primero; después, los que más tickets tienen.
      .sort((a, b) => (Number(b.winnerPositions.length > 0) - Number(a.winnerPositions.length > 0)) || (b.tickets.length - a.tickets.length) || a.name.localeCompare(b.name, 'es'));
  }, [raffle, threshold]);

  const q = search.trim().toLowerCase();
  const filtered = q ? participants.filter((p) => p.name.toLowerCase().includes(q) || (p.phone ?? '').includes(q)) : participants;
  const visible = filtered.slice(0, shown);

  const handleSetPrinted: SetPrinted = async (ids, printed) => {
    try {
      await rafflesApi.setTicketsPrinted(raffle.id, ids, printed);
      onPrintChanged();
      if (!printed) toast.success(ids.length === 1 ? 'Ticket de vuelta a pendiente' : `${ids.length} tickets de vuelta a pendientes`);
    } catch (err) {
      handleApiError(err, 'Error al actualizar los tickets');
    }
  };

  return (
    <div>
      <div className="px-4 pb-3 sm:px-5">
        <Input
          aria-label="Buscar participante"
          placeholder="Buscar por nombre o teléfono"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }}
          leftAddon={<Icon name="search" size={18} />}
        />
      </div>

      {participants.length === 0 ? (
        <EmptyState
          compact
          icon="users"
          title="Todavía no hay participantes"
          description={isSpending
            ? 'Los clientes aparecen al consumir con su nombre asignado en el pedido.'
            : 'Los tickets se generan al vender a un cliente lo que da tickets en este sorteo.'}
        />
      ) : filtered.length === 0 ? (
        <EmptyState compact icon="search" title={`Nadie con "${search.trim()}"`} />
      ) : (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {visible.map((p) => (
              <ParticipantRow
                key={p.customerId}
                p={p}
                threshold={threshold}
                raffleName={raffle.name}
                printSettings={printSettings}
                onSetPrinted={handleSetPrinted}
              />
            ))}
          </ul>
          <div className="flex flex-col items-center gap-2 border-t border-line px-4 py-3">
            <p className="text-label text-soft">
              {filtered.length > visible.length
                ? `Mostrando ${visible.length} de ${filtered.length} clientes`
                : filtered.length === 1 ? '1 cliente' : `${filtered.length} clientes`}
            </p>
            {filtered.length > visible.length && (
              <Button variant="secondary" size="sm" onClick={() => setShown((n) => n + PAGE)}>Ver más</Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

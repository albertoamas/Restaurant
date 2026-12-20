import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { RaffleStatus } from '@pos/shared';
import { useAuth } from '../context/auth.context';
import { useSettingsStore } from '../store/settings.store';
import { ActionMenu, type ActionMenuItem } from '../components/ui/ActionMenu';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import toast from 'react-hot-toast';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageShell } from '../components/ui/PageShell';
import { Skeleton } from '../components/ui/Skeleton';
import { ParticipantsList } from '../components/raffles/ParticipantsModal';
import { StatusBadge } from '../components/raffles/StatusBadge';
import { ticketRule } from '../components/raffles/RaffleCard';
import { WinnerModal } from '../components/raffles/WinnerModal';
import { DeleteRaffleModal } from '../components/raffles/DeleteRaffleModal';
import { VoidWinnerModal } from '../components/raffles/VoidWinnerModal';
import { RegisterWinnerModal } from '../components/raffles/RegisterWinnerModal';
import { EditRaffleModal } from '../components/raffles/EditRaffleModal';
import { PrizesSection } from '../components/raffles/PrizesSection';
import { RaffleStepBand } from '../components/raffles/RaffleStepBand';
import { rafflesApi } from '../api/raffles.api';
import { handleApiError } from '../utils/api-error';
import { printRaffleTickets } from '../utils/print';
import { useRaffleDetail } from '../hooks/useRaffleDetail';
import { formatTicketRanges, positionLabel } from '../utils/raffle-utils';
import { downloadExcelSheets } from '../utils/excel';

export function RaffleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  if (!id) {
    navigate('/raffles', { replace: true });
    return null;
  }
  return <RaffleDetailContent id={id} />;
}

function RaffleDetailContent({ id }: { id: string }) {
  const navigate = useNavigate();
  const goBack = () => navigate('/raffles');
  const [editOpen, setEditOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  const {
    raffle, setRaffle, loading, error, busy,
    registerOpen, setRegisterOpen,
    deleteConfirm, setDeleteConfirm,
    drawnWinner, setDrawnWinner,
    voidConfirmId, setVoidConfirmId,
    handleClose, handleReopen, handleVoidWinner, handleDelete, handleRegisterWinner,
    isDrawable, canVoid,
    activeWinnersCount, reload,
  } = useRaffleDetail(id, goBack);

  const { user } = useAuth();
  const { businessAddress, businessPhone, receiptSlogan } = useSettingsStore();
  const business = { name: user?.tenantName ?? '', address: businessAddress || undefined, phone: businessPhone || undefined };
  const ticketPrintSettings = {
    businessName:    user?.tenantName ?? '',
    businessAddress: businessAddress || undefined,
    businessPhone:   businessPhone   || undefined,
    receiptSlogan:   receiptSlogan   || undefined,
  };

  if (loading) {
    return <PageShell><div className="space-y-4"><Skeleton variant="card" /><Skeleton variant="card" /></div></PageShell>;
  }
  if (error || !raffle) {
    return (
      <PageShell>
        <EmptyState
          icon="ticket"
          title="No se pudo abrir el sorteo"
          description="Puede que lo hayan eliminado o que no tengas acceso."
          action={<Button variant="secondary" onClick={goBack}>Volver a Sorteos</Button>}
        />
      </PageShell>
    );
  }

  const next = raffle.nextPositionToDraw;
  const participantCount = new Set(raffle.tickets.map((t) => t.customerId)).size;
  const pendingTickets = raffle.tickets.filter((t) => t.printedAt === null);
  const pendingCount = pendingTickets.length;
  const lastDrawn = raffle.winners.filter((w) => !w.voided).map((w) => w.drawnAt).sort().pop();
  const finishedOn = lastDrawn
    ? new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'long', timeZone: 'America/La_Paz' }).format(new Date(lastDrawn))
    : undefined;

  /** Imprime de una vez todas las tiras que faltan para el ánfora y las marca como impresas. */
  const printAllPending = async () => {
    if (pendingCount === 0) return;
    setPrinting(true);
    try {
      const sorted = [...pendingTickets].sort((a, b) => a.ticketNumber - b.ticketNumber);
      printRaffleTickets(sorted.map((t) => ({ ticketNumber: t.ticketNumber, customerName: t.customer.name })), raffle.name, ticketPrintSettings);
      // El servidor acepta hasta 1000 por pedido.
      for (let i = 0; i < sorted.length; i += 1000) {
        await rafflesApi.setTicketsPrinted(raffle.id, sorted.slice(i, i + 1000).map((t) => t.id), true);
      }
      toast.success(pendingCount === 1 ? '1 tira impresa para el ánfora' : `${pendingCount} tiras impresas para el ánfora`);
      void reload();
    } catch (err) {
      handleApiError(err, 'No se pudieron marcar los tickets como impresos');
    } finally {
      setPrinting(false);
    }
  };
  const voiding = raffle.winners.find((w) => w.id === voidConfirmId) ?? null;

  /** Participantes con sus tickets y ganadores: lo que conviene guardar antes de eliminar el sorteo. */
  const exportRecord = () => {
    const byCustomer = new Map<string, { name: string; phone: string | null; numbers: number[] }>();
    for (const t of raffle.tickets) {
      const entry = byCustomer.get(t.customerId) ?? { name: t.customer.name, phone: t.customer.phone, numbers: [] };
      entry.numbers.push(t.ticketNumber);
      byCustomer.set(t.customerId, entry);
    }
    const winners = raffle.winners.filter((w) => !w.voided).sort((a, b) => a.position - b.position);
    downloadExcelSheets(`sorteo-${raffle.name}`, [
      {
        title: 'Participantes',
        headers: ['Nombre', 'Teléfono', 'Tickets', 'Cantidad'],
        rows: [...byCustomer.values()]
          .sort((a, b) => a.name.localeCompare(b.name, 'es'))
          .map((c) => [c.name, c.phone ?? '-', formatTicketRanges(c.numbers), String(c.numbers.length)]),
      },
      {
        title: 'Ganadores',
        headers: ['Lugar', 'Nombre', 'Teléfono', 'Ticket', 'Fecha del sorteo', 'Premio'],
        rows: winners.map((w) => [
          positionLabel(w.position), w.customer.name, w.customer.phone ?? '-', String(w.ticketNumber),
          new Date(w.drawnAt).toLocaleDateString('es-BO'), w.prizeDescription ?? '-',
        ]),
      },
    ]);
  };
  const hasRecord = raffle.tickets.length > 0 || activeWinnersCount > 0;

  const menu: ActionMenuItem[] = [
    { label: 'Editar sorteo', icon: 'edit', onSelect: () => setEditOpen(true) },
    ...(hasRecord && raffle.status !== 'DRAWN' ? [{ label: 'Descargar registro', icon: 'download' as const, onSelect: exportRecord }] : []),
    ...(raffle.status !== 'ACTIVE' ? [{ label: 'Eliminar sorteo', icon: 'trash' as const, danger: true, onSelect: () => setDeleteConfirm(true) }] : []),
  ];

  const clientCount = participantCount;
  const ticketCount = raffle.ticketCount;

  return (
    <PageShell>
      {/* El menú al lado del título también en celular: en las acciones del encabezado quedaba solo en una fila. */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <PageHeader
            title={raffle.name}
            meta={<StatusBadge status={raffle.status as RaffleStatus} />}
            description={ticketRule(raffle)}
          />
        </div>
        <ActionMenu label="Más acciones del sorteo" items={menu} />
      </div>

      <RaffleStepBand
        status={raffle.status as RaffleStatus}
        pending={pendingCount}
        ticketCount={ticketCount}
        nextPosition={isDrawable ? next : null}
        nextPrize={next !== null ? raffle.prizes.find((p) => p.position === next)?.prizeDescription : undefined}
        finishedOn={finishedOn}
        busy={printing ? 'print' : busy}
        onPrintPending={() => { void printAllPending(); }}
        onClose={() => { void handleClose(); }}
        onReopen={() => { void handleReopen(); }}
        onRegister={() => setRegisterOpen(true)}
        onExport={hasRecord ? exportRecord : undefined}
      />

      <p className="mb-4 px-0.5 text-body text-soft tabular-nums">
        <span className="font-semibold text-main">{ticketCount === 1 ? '1 ticket' : `${ticketCount} tickets`}</span>
        {clientCount > 0 && ` de ${clientCount === 1 ? '1 cliente' : `${clientCount} clientes`}`}.
        {ticketCount > 0 && (pendingCount === 0
          ? ' Todos en el ánfora.'
          : ` ${ticketCount - pendingCount} en el ánfora, ${pendingCount === 1 ? 'falta 1' : `faltan ${pendingCount}`}.`)}
        {isDrawable && ` Sorteados ${activeWinnersCount} de ${raffle.numberOfWinners}.`}
      </p>

      {/* Participantes a la izquierda (ahí se trabaja); premios a la derecha y fijos al bajar. En celular, premios primero. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card padding="none" className="lg:sticky lg:top-20 lg:order-2">
          <h2 className="px-4 pt-4 pb-3 text-heading font-semibold text-main sm:px-5">Premios</h2>
          <PrizesSection
            prizes={raffle.prizes}
            winners={raffle.winners}
            raffleName={raffle.name}
            nextPosition={isDrawable ? next : null}
            canVoid={canVoid}
            onVoid={(w) => setVoidConfirmId(w.id)}
            business={business}
          />
        </Card>

        <Card padding="none" className="lg:order-1">
          <h2 className="px-4 pt-4 pb-3 text-heading font-semibold text-main sm:px-5">Participantes</h2>
          <ParticipantsList raffle={raffle} printSettings={ticketPrintSettings} onPrintChanged={() => { void reload(); }} />
        </Card>
      </div>

      {registerOpen && next !== null && (
        <RegisterWinnerModal
          position={next}
          prize={raffle.prizes.find((p) => p.position === next)?.prizeDescription}
          tickets={raffle.tickets}
          loading={busy === 'register'}
          onClose={() => setRegisterOpen(false)}
          onConfirm={(ticketNumber) => { void handleRegisterWinner(ticketNumber); }}
        />
      )}

      {voiding && (
        <VoidWinnerModal
          winner={voiding}
          loading={!!busy && busy.startsWith('void-')}
          onClose={() => setVoidConfirmId(null)}
          onConfirm={(reason) => { void handleVoidWinner(voiding.id, reason); }}
        />
      )}

      {deleteConfirm && (
        <DeleteRaffleModal
          raffleName={raffle.name}
          loading={busy === 'delete'}
          hasRecord={hasRecord}
          onExport={exportRecord}
          onClose={() => setDeleteConfirm(false)}
          onConfirm={handleDelete}
        />
      )}

      {drawnWinner && <WinnerModal raffleName={raffle.name} winner={drawnWinner} onClose={() => setDrawnWinner(null)} />}

      {editOpen && (
        <EditRaffleModal raffle={raffle} onClose={() => setEditOpen(false)} onUpdated={(updated) => setRaffle(updated)} />
      )}
    </PageShell>
  );
}

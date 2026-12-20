import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CashSessionStatus, UserRole } from '@pos/shared';
import type { CashSessionDto } from '@pos/shared';
import { cashSessionApi } from '../api/cash-session.api';
import { useAuth } from '../context/auth.context';
import { useSettingsStore } from '../store/settings.store';
import { buttonClasses } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageShell } from '../components/ui/PageShell';
import { Skeleton } from '../components/ui/Skeleton';
import { useCashSession, useCashClosings } from '../hooks/useCashSession';
import { useBranchNames } from '../hooks/useBranches';
import { handleApiError } from '../utils/api-error';
import { CashAmountModal } from '../components/cash/CashAmountModal';
import { ClosingDetailModal } from '../components/cash/ClosingDetailModal';
import { CashSessionRow } from '../components/cash/CashSessionRow';
import { OpenShift, ClosedShift } from '../components/cash/CurrentShift';
import { PickBranch } from '../components/branch/PickBranch';

/** Cierres que se ven en la página; el resto, en el historial. */
const RECENT_CLOSINGS = 3;

export function CashPage() {
  const { cashEnabled } = useSettingsStore();
  const { currentBranchId, user } = useAuth();
  const isOwner = user?.role === UserRole.OWNER;
  const { session, loading, reload } = useCashSession(currentBranchId);
  // Los cierres muestran el esperado y la diferencia: son del dueño.
  const closingsQuery = useCashClosings(currentBranchId, isOwner);
  const [selectedClosing, setSelectedClosing] = useState<CashSessionDto | null>(null);
  const { branchName } = useBranchNames();
  const branchLabel = branchName(currentBranchId);
  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);

  if (!cashEnabled) return <Navigate to="/pos" replace />;

  const isOpen = session?.status === CashSessionStatus.OPEN;
  const closedSessions = closingsQuery.closings;
  const lastClosed = closedSessions[0] ?? null;

  const header = (
    <PageHeader
      title="Caja"
      description={branchLabel ? `Sucursal ${branchLabel}` : undefined}
      actions={isOwner && currentBranchId ? (
        <Link to="/cash/history" className={buttonClasses({ variant: 'secondary' })}>Historial</Link>
      ) : undefined}
      meta={currentBranchId && !loading && (
        isOpen ? <Badge variant="success" dot>Abierta</Badge> : <Badge dot>Cerrada</Badge>
      )}
    />
  );

  if (!currentBranchId) {
    return <PageShell>{header}<PickBranch description="Cada sucursal tiene su propia caja." /></PageShell>;
  }

  const handleOpen = async (amount: number, notes?: string) => {
    try {
      await cashSessionApi.open({ openingAmount: amount, notes }, currentBranchId);
      toast.success('Caja abierta');
      setShowOpen(false);
      reload();
    } catch (err) {
      handleApiError(err, 'Error al abrir caja');
    }
  };

  const handleClose = async (amount: number, notes?: string) => {
    try {
      await cashSessionApi.close({ closingAmount: amount, notes }, currentBranchId);
      toast.success('Caja cerrada');
      setShowClose(false);
      reload();
    } catch (err) {
      handleApiError(err, 'Error al cerrar caja');
    }
  };

  const showClosings = isOwner;

  return (
    <PageShell>
      {header}

      <div className={showClosings ? 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] items-start' : 'max-w-3xl'}>
        {loading ? (
          <Skeleton variant="card" />
        ) : isOpen && session ? (
          <OpenShift session={session} isOwner={isOwner} onClose={() => setShowClose(true)} />
        ) : (
          <ClosedShift isOwner={isOwner} onOpen={() => setShowOpen(true)} />
        )}

        {showClosings && (
          <Card padding="none">
            <div className="px-5 pt-4">
              <h2 className="text-heading font-semibold text-main">Últimos cierres</h2>
            </div>
            {closingsQuery.loading ? (
              <div className="p-5"><Skeleton variant="rect" h="160px" /></div>
            ) : closedSessions.length === 0 ? (
              <EmptyState compact icon="cash" title="Todavía no hay cierres" description="Aquí verás cada cierre con lo que se contó y si cuadró." />
            ) : (
              <>
                <ul className="px-5 pt-1 pb-2 divide-y divide-line">
                  {closedSessions.slice(0, RECENT_CLOSINGS).map((s) => (
                    <CashSessionRow key={s.id} session={s} onSelect={setSelectedClosing} />
                  ))}
                </ul>
                {closingsQuery.total > RECENT_CLOSINGS && (
                  <div className="px-5 py-3 border-t border-line">
                    <Link to="/cash/history" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>Ver historial</Link>
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </div>

      <CashAmountModal
        isOpen={showOpen}
        onClose={() => setShowOpen(false)}
        onConfirm={handleOpen}
        title="Abrir caja"
        amountLabel="Efectivo en el cajón"
        confirmLabel="Abrir caja"
        suggestion={lastClosed ? { amount: lastClosed.openingAmount, note: 'como el último turno' } : undefined}
      />

      <CashAmountModal
        isOpen={showClose}
        onClose={() => setShowClose(false)}
        onConfirm={handleClose}
        title="Cerrar caja"
        amountLabel="Efectivo contado"
        confirmLabel="Cerrar caja"
        breakdown={session ? {
          openingAmount: session.openingAmount,
          cashSales: session.cashSales ?? 0,
          expectedAmount: session.openingAmount + (session.cashSales ?? 0),
        } : undefined}
      />

      <ClosingDetailModal session={selectedClosing} onClose={() => setSelectedClosing(null)} />
    </PageShell>
  );
}

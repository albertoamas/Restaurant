import { Link } from 'react-router';
import { HomeCash } from '../components/home/HomeCash';
import { HomeStat } from '../components/home/HomeStat';
import { WeekBars } from '../components/home/WeekBars';
import { ChartCard } from '../components/report';
import { Button, buttonClasses } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageShell } from '../components/ui/PageShell';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/auth.context';
import { useBranches } from '../hooks/useBranches';
import { useBranchesCash, useHomeSummary } from '../hooks/useHomeSummary';
import { useNow } from '../hooks/useNow';
import { useSettingsStore } from '../store/settings.store';
import { today } from '../utils/date';
import { bs } from '../utils/money';

/** Cómo va el negocio hoy, sin elegir nada. El análisis por fechas vive en Reportes. */
export function HomePage() {
  useNow(); // Vuelve a dibujar con el reloj: al pasar la medianoche, "hoy" cambia solo.
  const day = today();
  const { currentBranchId } = useAuth();
  const cashEnabled = useSettingsStore((s) => s.cashEnabled);
  const { branches } = useBranches();
  const { days, expenses, loading, failed, reload } = useHomeSummary(day, currentBranchId ?? undefined);

  const shown = branches.filter((b) => b.isActive && (currentBranchId === null || b.id === currentBranchId));
  const cash = useBranchesCash(shown, cashEnabled);
  const branchLabel = branches.length > 1
    ? currentBranchId ? branches.find((b) => b.id === currentBranchId)?.name : 'Todas las sucursales'
    : undefined;

  const now = days?.[days.length - 1];
  const yesterday = days?.[days.length - 2];
  const net = now && expenses !== null ? now.totalSales - expenses : null;

  const openCount = cash.filter((c) => c.open).length;
  const cashReady = cash.length > 0 && cash.every((c) => !c.loading && !c.failed);
  const cashValue = !cashReady ? '-'
    : cash.length === 1 ? (openCount ? 'Abierta' : 'Cerrada')
    : openCount === 0 ? 'Cerradas'
    : openCount === 1 ? '1 abierta' : `${openCount} abiertas`;

  return (
    <PageShell>
      <PageHeader title="Inicio" description={branchLabel} />

      {loading ? (
        <Skeleton variant="card" />
      ) : failed || !days || !now || !yesterday ? (
        <EmptyState icon="chart" title="No se pudieron cargar las ventas" description="Revisa la conexión e inténtalo de nuevo." action={<Button onClick={reload}>Reintentar</Button>} />
      ) : (
        <div className="space-y-4">
          {/* El único bloque de color de la pantalla: la venta de hoy contra la semana. */}
          <section
            aria-label="Ventas de hoy"
            className="grid gap-6 rounded-card bg-brand-deep p-5 text-white shadow-raised sm:p-7 md:grid-cols-2 md:items-end"
          >
            <div>
              <h2 className="text-body font-semibold">Vendido hoy</h2>
              <p className="mt-1 font-display text-[clamp(2.25rem,13vw,3.25rem)] font-extrabold leading-none tabular-nums whitespace-nowrap sm:text-[4.5rem]">{bs(now.totalSales)}</p>
              <p className="mt-3 text-body font-medium">
                {now.orderCount === 1 ? '1 pedido' : `${now.orderCount} pedidos`}. Ayer: {bs(yesterday.totalSales)} en todo el día.
              </p>
              <Link to="/report" className="mt-4 inline-flex min-h-10 items-center rounded-control bg-white px-4 text-label font-semibold text-paper-ink transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                Ver reportes
              </Link>
            </div>
            <WeekBars days={days} />
          </section>

          <div className={`grid grid-cols-2 max-[359px]:grid-cols-1 gap-3 ${cashEnabled ? 'sm:grid-cols-3' : ''}`}>
            <HomeStat icon="receipt" tone="danger" label="Gastos de hoy" value={expenses === null ? '-' : bs(expenses)} />
            <HomeStat
              icon={net !== null && net < 0 ? 'trending-down' : 'trending-up'}
              tone={net !== null && net < 0 ? 'danger' : 'success'}
              label="Ganancia de hoy"
              value={net === null ? '-' : `${net < 0 ? '-' : ''}${bs(Math.abs(net))}`}
              valueClass={net === null || net === 0 ? 'text-main' : net < 0 ? 'text-danger-text' : 'text-success-text'}
            />
            {cashEnabled && <HomeStat className="max-sm:col-span-full max-sm:flex-row max-sm:items-center" icon="cash" tone="neutral" label="Caja" value={cashValue} />}
          </div>

          {cashEnabled && cash.length > 0 && (
            <ChartCard title={cash.length > 1 ? 'Caja por sucursal' : 'Turno de caja'} action={<Link to="/cash" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>Ver caja</Link>}>
              <HomeCash rows={cash} />
            </ChartCard>
          )}
        </div>
      )}
    </PageShell>
  );
}

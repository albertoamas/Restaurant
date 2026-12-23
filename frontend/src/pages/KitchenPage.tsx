import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { OrderDto } from '@pos/shared';
import { useAuth } from '../context/auth.context';
import { useKitchenOrders } from '../hooks/useKitchenOrders';
import { useKitchenSound } from '../hooks/useKitchenSound';
import { useFullscreen } from '../hooks/useFullscreen';
import { useBranchNames } from '../hooks/useBranches';
import { useNow } from '../hooks/useNow';
import { formatBoliviaTime } from '../utils/date';
import { Icon } from '../components/ui/Icon';
import type { IconName } from '../components/ui/Icon';
import { BrandMark } from '../components/ui/BrandMark';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { KitchenCard } from '../components/kitchen/KitchenCard';
import { StatusBarFill } from '../components/pwa/StatusBarFill';
import { PickBranch } from '../components/branch/PickBranch';

/** Los tiempos se muestran en minutos: basta con recalcular cada 15 s. */
const TICK_MS = 15_000;

type Filter = 'all' | 'pending' | 'preparing';

/** Botón de ícono de la barra (44 px, táctil), sobre la franja noche. */
function BarButton({ icon, label, onClick, pressed, attention = false, className = '' }: {
  icon: IconName; label: string; onClick: () => void; pressed?: boolean; attention?: boolean; className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={[
        className,
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-control border transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
        attention ? 'border-warning text-warning' : 'border-on-night/20 text-on-night/85 hover:bg-on-night/10 hover:text-on-night',
      ].join(' ')}
    >
      <Icon name={icon} size={20} />
    </button>
  );
}

/** Contador de una fase en la barra. */
function PhaseCount({ dot, count, label }: { dot: string; count: number; label: string }) {
  return (
    <span className="flex items-center gap-2 rounded-full bg-on-night/10 px-3 py-1.5 text-label font-semibold">
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <span className="font-display text-heading font-extrabold leading-none tabular-nums">{count}</span>
      {label}
    </span>
  );
}

/**
 * Tablero de cocina: una sola grilla de comandas que llena la pantalla, como un riel. Primero lo
 * que está en preparación (se termina antes), después lo nuevo; en cada grupo, el más viejo.
 */
export function KitchenPage() {
  const navigate = useNavigate();
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();
  const sound = useKitchenSound();
  const fullscreen = useFullscreen();
  const { pending, preparing, loading, updateStatus, refresh } = useKitchenOrders(currentBranchId, sound.play);
  const now = useNow(TICK_MS);
  const [filter, setFilter] = useState<Filter>('all');

  const branchLabel = branchName(currentBranchId);
  const nextId = pending[0]?.id;

  const board: OrderDto[] = useMemo(
    () => filter === 'pending' ? pending : filter === 'preparing' ? preparing : [...preparing, ...pending],
    [filter, pending, preparing],
  );

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: 'all',       label: 'Todos',        count: pending.length + preparing.length },
    { value: 'pending',   label: 'Por preparar', count: pending.length },
    { value: 'preparing', label: 'Preparando',   count: preparing.length },
  ];

  // El navegador no deja sonar hasta el primer toque: el parlante lo avisa en ámbar.
  const soundBlocked = sound.enabled && sound.blocked;

  return (
    <div className="flex min-h-dvh flex-col bg-surface-page md:h-dvh">
      <StatusBarFill className="bg-night" />
      {/* Franja noche: la misma en los dos temas, como la barra de una pantalla de cocina. */}
      <header className="flex shrink-0 items-center gap-3 bg-night px-4 py-3 text-on-night sm:gap-4 sm:px-6">
        <BrandMark size={34} />
        <div className="min-w-0">
          <h1 className="font-display text-title font-extrabold uppercase leading-none">Cocina</h1>
          {branchLabel && <p className="mt-0.5 truncate text-caption text-on-night/70">Sucursal {branchLabel}</p>}
        </div>
        {currentBranchId && (
          <div className="ml-2 hidden items-center gap-2 lg:flex">
            <PhaseCount dot="bg-warning" count={pending.length} label="por preparar" />
            <PhaseCount dot="bg-info" count={preparing.length} label="preparando" />
          </div>
        )}
        <span className="flex-1" />
        <span className="hidden font-display text-[30px] font-bold leading-none tracking-wide tabular-nums sm:block">
          {formatBoliviaTime(new Date(now).toISOString())}
        </span>
        <div className="flex items-center gap-2">
          <BarButton
            icon={sound.enabled && !soundBlocked ? 'volume' : 'volume-off'}
            label={soundBlocked
              ? 'Toca para activar el aviso de pedidos nuevos'
              : sound.enabled ? 'Silenciar aviso de pedidos nuevos' : 'Activar aviso de pedidos nuevos'}
            pressed={sound.enabled}
            attention={soundBlocked}
            // Bloqueado, el toque ya lo desbloquea (lo escucha useKitchenSound): no hay que apagarlo.
            onClick={soundBlocked ? () => {} : sound.toggle}
          />
          {fullscreen.supported && (
            <BarButton
              icon={fullscreen.active ? 'minimize' : 'maximize'}
              label={fullscreen.active ? 'Salir de pantalla completa' : 'Pantalla completa'}
              onClick={fullscreen.toggle}
              className="max-sm:hidden"
            />
          )}
          <BarButton icon="refresh" label="Actualizar pedidos" onClick={() => { void refresh(); }} className="max-sm:hidden" />
          <button
            type="button"
            onClick={() => navigate('/pos')}
            aria-label="Volver al panel"
            className="flex h-11 shrink-0 items-center gap-2 rounded-control border border-on-night/20 px-3 font-semibold text-on-night/85 transition-colors hover:bg-on-night/10 hover:text-on-night focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
          >
            <Icon name="arrow-left" size={18} />
            <span className="hidden sm:inline">Volver</span>
          </button>
        </div>
      </header>

      {!currentBranchId ? (
        <main className="flex-1">
          <PickBranch description="La cocina muestra los pedidos de una sucursal." />
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <div role="radiogroup" aria-label="Mostrar" className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-4 sm:px-6">
            {filters.map((f) => {
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setFilter(f.value)}
                  className={[
                    'shrink-0 rounded-full border px-4 py-2 text-body font-semibold transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
                    active ? 'border-ink bg-ink text-on-ink' : 'border-line bg-surface-card text-soft hover:text-main',
                  ].join(' ')}
                >
                  {f.label}
                  <span className="ml-1.5 tabular-nums opacity-70">{f.count}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 px-4 pt-4 pb-6 sm:px-6 md:overflow-y-auto">
            {loading ? (
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr))]">
                <Skeleton variant="card" /><Skeleton variant="card" /><Skeleton variant="card" />
              </div>
            ) : board.length === 0 ? (
              <EmptyState
                icon={filter === 'preparing' ? 'flame' : 'orders'}
                title={filter === 'preparing' ? 'Nada en preparación' : 'Sin pedidos por preparar'}
                description="Los pedidos nuevos aparecen aquí al instante."
              />
            ) : (
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr))]">
                {board.map((order) => (
                  <KitchenCard
                    key={order.id}
                    order={order}
                    now={now}
                    isNext={order.id === nextId}
                    onAction={updateStatus}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}

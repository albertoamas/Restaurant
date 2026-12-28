import { useRef } from 'react';
import { useBranchSelector } from '../../hooks/useBranchSelector';
import { useDismiss } from '../../hooks/useDismiss';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Icon } from '../ui/Icon';
import { BranchBox, BranchMenu, branchLabel } from './BranchSelector';

/**
 * Selector de sucursal del dueño: `box` en los menús y `line` bajo el nombre del negocio, en la
 * barra superior de celular y tablet. Si hay un pedido a medias, avisa antes de borrarlo.
 */
export function BranchSwitcher({ variant = 'box', onDone }: { variant?: 'box' | 'line'; onDone?: () => void }) {
  const s = useBranchSelector(onDone);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, s.isOpen, s.close);
  const label = s.loaded || s.branches.length > 0 ? branchLabel(s.branches, s.currentBranch) : '-';

  // Con una sola sucursal no hay nada que elegir y el nombre sobra en la barra.
  if (variant === 'line' && !s.canSelect) return null;

  return (
    <div ref={ref} className="relative min-w-0">
      {variant === 'line' ? (
        <button
          type="button"
          onClick={s.toggle}
          aria-haspopup="menu"
          aria-expanded={s.isOpen}
          aria-label={`Sucursal: ${label}. Cambiar`}
          // El área táctil es más alta que el texto, sin agrandar la barra.
          className="relative flex max-w-full items-center gap-1 text-label font-semibold leading-tight text-primary-700 after:absolute after:-inset-x-2 after:-bottom-2.5 after:-top-5 dark:text-primary-400"
        >
          <span className="truncate">{label}</span>
          <Icon name="chevron-down" size={14} strokeWidth={2} className={`shrink-0 transition-transform duration-150 ${s.isOpen ? 'rotate-180' : ''}`} />
        </button>
      ) : (
        <BranchBox caption="Sucursal" name={label} onClick={s.canSelect ? s.toggle : undefined} expanded={s.canSelect ? s.isOpen : undefined} />
      )}

      {s.isOpen && s.canSelect && (
        <BranchMenu
          branches={s.branches}
          currentBranchId={s.currentBranchId}
          onSelect={s.select}
          className={`absolute top-full left-0 z-50 ${variant === 'line' ? 'mt-3 w-64' : 'right-0 mt-1.5'}`}
        />
      )}

      <ConfirmModal
        isOpen={s.pending !== undefined}
        onClose={s.cancel}
        onConfirm={s.confirm}
        variant="danger"
        title="Cambiar de sucursal"
        message={`Tienes ${s.cartCount === 1 ? '1 producto' : `${s.cartCount} productos`} en el pedido. Si cambias a ${s.pending ? s.branches.find((b) => b.id === s.pending)?.name ?? 'otra sucursal' : 'todas las sucursales'}, se borra.`}
        confirmLabel="Cambiar y borrar"
        cancelLabel="Seguir aquí"
      />
    </div>
  );
}

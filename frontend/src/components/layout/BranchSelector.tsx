/** Piezas del selector de sucursal; las junta `BranchSwitcher`. */

import { Icon } from '../ui/Icon';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '../ui/Menu';
import type { BranchDto } from '@pos/shared';

/** Sin sucursal elegida se ven todas juntas. */
const ALL_BRANCHES_LABEL = 'Todas las sucursales';

export const branchLabel = (branches: BranchDto[], current: BranchDto | null) =>
  current ? current.name : branches.length === 0 ? 'Sin sucursales' : ALL_BRANCHES_LABEL;

export function BranchMenu({ branches, currentBranchId, onSelect, className }: {
  branches: BranchDto[];
  currentBranchId: string | null;
  onSelect: (branchId: string | null) => void;
  className: string;
}) {
  return (
    <Menu label="Elegir sucursal" className={className}>
      <MenuLabel>Ver datos de</MenuLabel>
      <MenuItem icon="chart" selected={currentBranchId === null} onSelect={() => onSelect(null)}>
        {ALL_BRANCHES_LABEL}
      </MenuItem>
      <MenuSeparator />
      {branches.map((b) => (
        <MenuItem key={b.id} icon="map-pin" selected={b.id === currentBranchId} onSelect={() => onSelect(b.id)}>
          {b.name}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * Caja con la sucursal actual: botón para el dueño (abre el selector), solo lectura para el
 * cajero ("Tu sucursal").
 */
export function BranchBox({ caption, name, onClick, expanded }: {
  caption: string;
  name: string;
  onClick?: () => void;
  expanded?: boolean;
}) {
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon name="map-pin" size={16} strokeWidth={2} className="shrink-0 text-muted" />
        <span className="min-w-0 text-left">
          <span className="block text-caption text-muted">{caption}</span>
          <span className="block truncate text-label font-semibold text-main">{name}</span>
        </span>
      </span>
      {onClick && (
        <Icon
          name="chevron-down"
          size={16}
          strokeWidth={2}
          className={`shrink-0 text-muted transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
        />
      )}
    </>
  );
  const box = 'flex w-full min-h-12 items-center justify-between gap-2 rounded-control border border-line bg-surface-page px-3 py-1.5';

  if (!onClick) return <div className={box}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="menu"
      aria-expanded={expanded}
      className={`${box} transition-colors hover:bg-surface-2 hover:border-line-strong`}
    >
      {content}
    </button>
  );
}

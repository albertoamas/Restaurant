import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

/**
 * Menú desplegable del kit: la caja, sus opciones, separadores y títulos. Lo usan el selector de
 * sucursal y el menú del usuario. Quien lo abre decide dónde va (`className` con la posición) y
 * cuándo se cierra; aquí solo vive cómo se ve.
 */
export function Menu({ label, className = '', children }: {
  /** Nombre accesible del menú. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="menu"
      aria-label={label}
      className={`overflow-hidden rounded-card border border-line bg-surface-card py-1 shadow-floating animate-slide-down ${className}`}
    >
      {children}
    </div>
  );
}

export function MenuItem({ icon, selected = false, danger = false, onSelect, children }: {
  icon?: IconName;
  /** Opción elegida (sucursal actual): va en negrita y con un visto. */
  selected?: boolean;
  /** Acción destructiva o de salida (cerrar sesión). */
  danger?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role={selected ? 'menuitemradio' : 'menuitem'}
      aria-checked={selected || undefined}
      onClick={onSelect}
      className={[
        'flex w-full min-h-11 items-center gap-2.5 px-3.5 py-2 text-left text-body leading-snug transition-colors',
        'focus-visible:outline-none focus-visible:bg-surface-2',
        danger ? 'text-danger-text hover:bg-danger-soft' : 'text-main hover:bg-surface-2',
        selected ? 'font-semibold' : 'font-medium',
      ].join(' ')}
    >
      {icon && <Icon name={icon} size={17} className={`shrink-0 ${danger ? '' : 'text-muted'}`} />}
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {selected && <Icon name="check" size={16} strokeWidth={2.5} className="shrink-0 text-primary-700 dark:text-primary-400" />}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="mx-3 my-1 h-px bg-line" />;
}

/** Título de un grupo de opciones ("Ver datos de"). */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <p className="px-3.5 pt-2 pb-1 text-caption font-semibold text-muted">{children}</p>;
}

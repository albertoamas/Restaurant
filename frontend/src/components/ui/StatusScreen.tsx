import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

/**
 * Pantalla completa de aviso, cuando no se puede seguir: un error de la app, un cajero sin
 * sucursal. Ícono, título condensado como el de cualquier pantalla, una explicación y la acción.
 */
export function StatusScreen({ icon = 'warning', title, children, action }: {
  icon?: IconName;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-page p-4">
      <div className="w-full max-w-sm rounded-dialog border border-line bg-surface-card p-8 text-center shadow-raised animate-in">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-warning-soft text-warning-text">
          <Icon name={icon} size={24} />
        </span>
        <h1 className="mt-4 font-display text-page font-extrabold uppercase text-main">{title}</h1>
        <p className="mt-2 text-body text-soft">{children}</p>
        <div className="mt-6">{action}</div>
      </div>
    </div>
  );
}

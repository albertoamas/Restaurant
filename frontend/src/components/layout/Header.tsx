import { useAuth } from '../../context/auth.context';
import { BranchSwitcher } from './BranchSwitcher';
import { useBranches } from '../../hooks/useBranches';
import { ConnectionStatus } from './ConnectionStatus';
import { BrandMark } from '../ui/BrandMark';
import { ThemeToggle } from '../ui/ThemeToggle';

/** "Martes, 29 de septiembre": solo la primera letra en mayúscula, como se escribe en español. */
function formatDate(): string {
  const s = new Date().toLocaleDateString('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Barra superior. No repite el título de la pantalla (cada pantalla tiene el suyo) ni el
 * usuario (está en el menú lateral). En celular y tablet muestra el negocio, porque no hay
 * Sidebar; el menú se abre desde "Más" (QuickNav).
 */
export function Header() {
  const { user } = useAuth();

  return (
    // Opaca: no es sticky, así que nada pasa por debajo, y en iOS 26 una barra translúcida bajo
    // la barra de estado de la app instalada se veía empañada.
    <header
      data-print-hide
      className="h-14 bg-surface-page border-b border-line px-4 sm:px-5 flex items-center justify-between gap-3 shrink-0 relative z-30"
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="lg:hidden flex items-center gap-2 min-w-0">
          <BrandMark size={28} className="md:hidden" />
          <div className="min-w-0">
            <p className="text-body font-semibold leading-tight text-main font-heading truncate">{user?.tenantName || 'Mi negocio'}</p>
            {user?.role === 'OWNER' ? <BranchSwitcher variant="line" /> : <CashierBranchLine branchId={user?.branchId} />}
          </div>
        </div>
        <span className="hidden lg:block text-label text-soft">{formatDate()}</span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <ConnectionStatus />
        <ThemeToggle />
      </div>
    </header>
  );
}

/** La sucursal del cajero, sin poder cambiarla. Con una sola en el negocio, el nombre sobra. */
function CashierBranchLine({ branchId }: { branchId?: string | null }) {
  const { branches } = useBranches();
  const name = branches.length > 1 ? branches.find((b) => b.id === branchId)?.name : undefined;
  return name ? <p className="truncate text-label leading-tight text-soft">{name}</p> : null;
}

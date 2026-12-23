import { useAuth } from '../../context/auth.context';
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
      className="h-14 bg-surface-page border-b border-line px-4 sm:px-5 flex items-center justify-between gap-3 shrink-0 relative z-10"
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="lg:hidden flex items-center gap-2 min-w-0">
          <BrandMark size={28} className="md:hidden" />
          <span className="text-body font-semibold text-main font-heading truncate">{user?.tenantName || 'Mi negocio'}</span>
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

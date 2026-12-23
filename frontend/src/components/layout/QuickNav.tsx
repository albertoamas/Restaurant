import { useLayoutEffect } from 'react';
import { NavLink, useLocation } from 'react-router';
import { Icon, type IconName } from '../ui/Icon';
import { BrandMark } from '../ui/BrandMark';
import { useQuickNav, type NavItem } from './nav';

/*
 * Navegación a un toque en celular y tablet. En los dos, "Más" abre el menú completo (AppLayout);
 * en escritorio (lg+) no se muestra: está el Sidebar.
 */

const ITEM = 'flex w-full flex-col items-center justify-center gap-0.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500/60';
const tone = (active: boolean) => (active ? 'text-primary-700 dark:text-primary-400' : 'text-soft hover:text-main');

/** Ícono con su nombre debajo. El fondo del ícono marca dónde estás, además del color. */
function Glyph({ icon, label, active }: { icon: IconName; label: string; active: boolean }) {
  return (
    <>
      <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active ? 'bg-primary-500/12' : ''}`}>
        <Icon name={icon} size={21} />
      </span>
      {label}
    </>
  );
}

function Items({ items, itemClass, menuOpen, onMore }: {
  items: NavItem[];
  itemClass: string;
  menuOpen: boolean;
  onMore: () => void;
}) {
  const { pathname } = useLocation();
  // En una pantalla que solo está en el menú completo, lo marcado es "Más".
  const elsewhere = !items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  return (
    <>
      {items.map((item) => (
        <li key={item.to} className="flex-1 md:flex-none">
          <NavLink to={item.to} className={({ isActive }) => `${ITEM} ${itemClass} ${tone(isActive)}`}>
            {({ isActive }) => <Glyph icon={item.icon} label={item.label} active={isActive} />}
          </NavLink>
        </li>
      ))}
      <li className="flex-1 md:flex-none">
        <button type="button" onClick={onMore} aria-haspopup="dialog" aria-expanded={menuOpen} className={`${ITEM} ${itemClass} ${tone(elsewhere)}`}>
          <Glyph icon="menu" label="Más" active={elsewhere} />
        </button>
      </li>
    </>
  );
}

interface QuickNavProps { menuOpen: boolean; onMore: () => void }

/** Celular: barra fija abajo. Su alto es `--bottom-nav` (styles/index.css), que vale 0 sin ella. */
export function BottomNav({ menuOpen, onMore }: QuickNavProps) {
  const { bar } = useQuickNav();

  // En <html> y no en el layout: el aviso de versión nueva vive fuera y también debe esquivarla.
  useLayoutEffect(() => {
    document.documentElement.dataset.bottomNav = '';
    return () => { delete document.documentElement.dataset.bottomNav; };
  }, []);

  return (
    <nav data-print-hide aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-30 h-[var(--bottom-nav)] border-t border-line bg-surface-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex h-full">
        <Items items={bar} itemClass="h-full" menuOpen={menuOpen} onMore={onMore} />
      </ul>
    </nav>
  );
}

/** Tablet: columna angosta a la izquierda, con el nombre debajo de cada ícono. */
export function NavRail({ menuOpen, onMore }: QuickNavProps) {
  const { rail } = useQuickNav();
  return (
    <aside data-print-hide className="fixed left-0 top-0 z-30 hidden h-dvh w-20 flex-col border-r border-line bg-surface-sidebar md:flex lg:hidden">
      <div className="flex h-14 shrink-0 items-center justify-center border-b border-line"><BrandMark size={32} /></div>
      <nav aria-label="Accesos rápidos" className="min-h-0 flex-1 overflow-y-auto py-2">
        <ul className="space-y-1">
          <Items items={rail} itemClass="min-h-15" menuOpen={menuOpen} onMore={onMore} />
        </ul>
      </nav>
    </aside>
  );
}

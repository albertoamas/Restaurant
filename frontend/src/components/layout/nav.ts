import { useAuth } from '../../context/auth.context';
import { useSellsHere } from '../../hooks/useSellsHere';
import { useSettingsStore } from '../../store/settings.store';
import type { IconName } from '../ui/Icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

/**
 * Menú de la app: una sola definición para el Sidebar (escritorio) y el menú móvil.
 * Antes eran dos listas que habían divergido en orden, etiquetas y permisos (el menú
 * móvil mostraba "Ajustes" a cajeros que no pueden entrar y les ocultaba "Mi rendición").
 *
 * Grupos: operación del día, gestión del negocio y administración.
 * La visibilidad por módulo repite la de ModuleRoute en App.tsx: si un módulo está
 * deshabilitado, su entrada desaparece del menú y la URL directa redirige.
 */
export function useNavGroups(): NavItem[][] {
  const { user } = useAuth();
  const { kitchenEnabled, ordersEnabled, cashEnabled, teamEnabled, branchesEnabled, rafflesEnabled } = useSettingsStore();
  const isOwner = user?.role === 'OWNER';
  const sellsHere = useSellsHere();

  const operation: NavItem[] = [
    ...(sellsHere ? [{ to: '/pos', label: 'Vender', icon: 'cart' as const }] : []),
    ...(kitchenEnabled && sellsHere ? [{ to: '/kitchen', label: 'Cocina', icon: 'flame' as const }] : []),
    ...(ordersEnabled ? [{ to: '/orders', label: 'Pedidos', icon: 'orders' as const }] : []),
    ...(cashEnabled ? [{ to: '/cash', label: 'Caja', icon: 'cash' as const }] : []),
  ];

  if (!isOwner) {
    return [operation, [{ to: '/mi-reporte', label: 'Mi rendición', icon: 'document' }]];
  }

  const management: NavItem[] = [
    { to: '/home', label: 'Inicio', icon: 'home' },
    { to: '/report', label: 'Reportes', icon: 'chart' },
    { to: '/expenses', label: 'Gastos', icon: 'receipt' },
    { to: '/customers', label: 'Clientes', icon: 'users' },
    ...(rafflesEnabled ? [{ to: '/raffles', label: 'Sorteos', icon: 'ticket' as const }] : []),
    { to: '/products', label: 'Productos', icon: 'box' },
  ];

  return [
    // El dueño que no vende aquí viene a ver cómo va el negocio: la gestión primero.
    ...(sellsHere ? [operation, management] : [management, operation]),
    [
      ...(teamEnabled ? [{ to: '/team', label: 'Equipo', icon: 'team' as const }] : []),
      ...(branchesEnabled ? [{ to: '/branches', label: 'Sucursales', icon: 'building' as const }] : []),
      { to: '/settings', label: 'Configuración', icon: 'settings' },
    ],
  ];
}

/** Lo que va a un toque según quién usa el equipo; el resto queda en "Más". */
const QUICK = {
  sells:   { bar: ['/pos', '/orders', '/cash'],     rail: ['/pos', '/kitchen', '/orders', '/cash'] },
  manages: { bar: ['/home', '/report', '/orders'],  rail: ['/home', '/report', '/expenses', '/orders', '/cash'] },
};

/**
 * Accesos rápidos: `bar` es la barra de abajo del celular (tres, más "Más") y `rail` la columna de
 * la tablet. Salen de `useNavGroups`, así que un módulo apagado tampoco aparece aquí.
 */
export function useQuickNav(): { bar: NavItem[]; rail: NavItem[] } {
  const items = useNavGroups().flat();
  const quick = useSellsHere() ? QUICK.sells : QUICK.manages;
  const pick = (routes: string[]) => routes.flatMap((to) => items.filter((i) => i.to === to));
  return { bar: pick(quick.bar), rail: pick(quick.rail) };
}

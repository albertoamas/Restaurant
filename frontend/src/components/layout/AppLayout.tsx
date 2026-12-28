import { useState, useEffect, useCallback, useRef } from 'react';
import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { BottomNav, NavRail } from './QuickNav';
import { StatusBarFill } from '../pwa/StatusBarFill';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { StatusScreen } from '../ui/StatusScreen';
import { NavBrand, NavList, UserMenu } from './NavParts';
import { useAuth } from '../../context/auth.context';
import { useSocketEvent } from '../../context/socket.context';
import { useCashSessionStore } from '../../store/cashSession.store';
import { useCartStore } from '../../store/cart.store';
import { cashSessionApi } from '../../api/cash-session.api';
import type { CashSessionDto } from '@pos/shared';
import { SOCKET_EVENTS } from '@pos/shared';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/query-keys';


export function AppLayout() {
  const { user, logout, refreshUser, currentBranchId } = useAuth();
  const [drawerOpen, setDrawerOpen]             = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('pos_sidebar') === '1');
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Menú móvil abierto: el foco entra al menú, Escape lo cierra desde cualquier lugar y al
  // cerrarse el foco vuelve al botón que lo abrió.
  useEffect(() => {
    if (!drawerOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    drawerRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, [drawerOpen]);

  const toggleSidebar = () => setSidebarCollapsed((c) => {
    localStorage.setItem('pos_sidebar', c ? '0' : '1');
    return !c;
  });
  const clearCart = useCartStore((s) => s.clear);
  const prevBranchRef = useRef<string | null>(null);

  // Clear cart when OWNER switches branches — items from branch A must not carry to branch B
  useEffect(() => {
    if (prevBranchRef.current !== null && prevBranchRef.current !== currentBranchId) {
      clearCart();
    }
    prevBranchRef.current = currentBranchId;
  }, [currentBranchId, clearCart]);

  // Sync cash session state globally so every page can read it
  const { setSession: setCashSession } = useCashSessionStore();

  useEffect(() => {
    if (!currentBranchId) return;
    // Al cambiar rápido de sucursal, la respuesta de la anterior puede llegar después.
    let stale = false;
    cashSessionApi.getCurrent(currentBranchId)
      .then((s) => { if (!stale) setCashSession(s); })
      .catch(() => { if (!stale) setCashSession(null); });
    return () => { stale = true; };
  }, [currentBranchId, setCashSession]);

  // Only update the global store when the event belongs to the currently selected branch
  const handleCashOpened = useCallback(
    (s: CashSessionDto) => { if (s.branchId === currentBranchId) setCashSession(s); },
    [setCashSession, currentBranchId],
  );
  const handleCashClosed = useCallback(
    (s: CashSessionDto) => { if (s.branchId === currentBranchId) setCashSession(s); },
    [setCashSession, currentBranchId],
  );

  useSocketEvent<CashSessionDto>(SOCKET_EVENTS.CASH_OPENED, handleCashOpened);
  useSocketEvent<CashSessionDto>(SOCKET_EVENTS.CASH_CLOSED, handleCashClosed);

  const queryClient = useQueryClient();
  const handleModulesUpdated = useCallback(() => { refreshUser(); }, [refreshUser]);
  // Cambió la configuración del negocio (por ejemplo, cómo salen los pedidos, que puede entregar
  // los abiertos): además de /auth/me, se releen los pedidos.
  const handleTenantUpdated = useCallback(() => {
    refreshUser();
    void queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll });
    void queryClient.invalidateQueries({ queryKey: queryKeys.kitchenOrdersAll });
  }, [refreshUser, queryClient]);
  useSocketEvent<void>(SOCKET_EVENTS.TENANT_MODULES_UPDATED, handleTenantUpdated);
  // El admin reinició el negocio: ventas y cajas ya no existen, así que se vuelve a pedir todo.
  const handleDataReset = useCallback(() => {
    clearCart();
    setCashSession(null);
    void queryClient.resetQueries();
  }, [clearCart, setCashSession, queryClient]);
  useSocketEvent<void>(SOCKET_EVENTS.TENANT_DATA_RESET, handleDataReset);
  // El dueño cambió mi sucursal: sin recargar, el POS pasa a la nueva o al aviso de sin sucursal.
  useSocketEvent<void>(SOCKET_EVENTS.USER_SESSION_UPDATED, handleModulesUpdated);


  if (user?.role === 'CASHIER' && !user.branchId) {
    return (
      <StatusScreen
        icon="map-pin"
        title="Sin sucursal"
        action={<Button variant="secondary" fullWidth onClick={logout}>Cerrar sesión</Button>}
      >
        Tu cuenta todavía no tiene sucursal. Pídele al dueño del negocio que te asigne una desde Equipo.
      </StatusScreen>
    );
  }

  return (
    // dvh y no vh: en iPhone 100vh es más alto que lo visible y toda la página se movía unos píxeles.
    <div className="min-h-screen supports-[height:100dvh]:min-h-dvh flex">
      <StatusBarFill className="bg-surface-page" />
      <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />

      <NavRail menuOpen={drawerOpen} onMore={() => setDrawerOpen(true)} />
      <BottomNav menuOpen={drawerOpen} onMore={() => setDrawerOpen(true)} />

      {/* Menú completo ('Más'): mismas piezas que el Sidebar (NavParts) para que muestren lo mismo.
          Entra por el lado del botón que lo abre: derecha en celular, izquierda en tablet. */}
      {drawerOpen && (
        <div
          data-print-hide
          className="lg:hidden fixed inset-0 bg-surface-overlay/50 z-40 backdrop-blur-sm animate-fade"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}
      <div
        data-print-hide
        role="dialog"
        aria-modal={drawerOpen || undefined}
        aria-label="Menú"
        // Cerrado queda fuera de pantalla: `inert` evita que sus enlaces reciban foco con Tab.
        inert={!drawerOpen}
        ref={drawerRef}
        className={`lg:hidden fixed top-0 right-0 md:right-auto md:left-0 h-full w-72 max-w-[85vw] z-50 flex flex-col bg-surface-sidebar border-l md:border-l-0 md:border-r border-line shadow-overlay duration-300 ease-out ${
          drawerOpen ? 'translate-x-0 transition-transform' : 'invisible transition-[transform,visibility] translate-x-full md:-translate-x-full'
        }`}
      >
        <NavBrand
          onNavigate={closeDrawer}
          trailing={
            <button
              onClick={closeDrawer}
              aria-label="Cerrar menú"
              className="w-10 h-10 -mr-2 shrink-0 flex items-center justify-center rounded-full text-muted hover:text-main hover:bg-surface-2 transition-colors"
            >
              <Icon name="x" size={20} />
            </button>
          }
        />
        <NavList onNavigate={closeDrawer} />
        <UserMenu onNavigate={closeDrawer} />
      </div>

      <div data-print-main className={`${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} md:max-lg:ml-20 pb-[var(--bottom-nav)] flex flex-col flex-1 min-w-0 min-h-screen supports-[height:100dvh]:min-h-dvh transition-[margin] duration-200`}>
        <Header />
        {/* Una pantalla con `data-page-scroll` se desplaza con la página: sin contenedor propio, su
            barra `sticky` se fija a la ventana. */}
        <main className="flex-1 overflow-auto max-lg:has-[[data-page-scroll]]:overflow-visible bg-surface-page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { useTheme } from './hooks/useTheme';
import { AuthProvider } from './context/auth.context';
import { SocketProvider } from './context/socket.context';
import { PrivateRoute } from './routes/PrivateRoute';
import { useSellsHere } from './hooks/useSellsHere';
import { useSettingsStore } from './store/settings.store';
import { LoginPage } from './pages/LoginPage';
import { PosPage } from './pages/PosPage';
import { OrdersPage } from './pages/OrdersPage';
import { HomePage } from './pages/HomePage';
import { ReportPage } from './pages/ReportPage';
import { ProductsPage } from './pages/ProductsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TeamPage } from './pages/TeamPage';
import { KitchenPage } from './pages/KitchenPage';
import { CashPage } from './pages/CashPage';
import { CashHistoryPage } from './pages/CashHistoryPage';
import { AppLayout } from './components/layout/AppLayout';
import { OwnerRoute } from './routes/OwnerRoute';
import { BranchesPage } from './pages/BranchesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { CustomersPage } from './pages/CustomersPage';
import { RafflesPage } from './pages/RafflesPage';
import { RaffleDetailPage } from './pages/RaffleDetailPage';
import { AdminPage } from './pages/AdminPage';
import { LandingPage } from './pages/LandingPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { CashierAccountPage } from './pages/CashierAccountPage';
import { CashierReportPage } from './pages/CashierReportPage';
import { ScrollToTop } from './components/layout/ScrollToTop';

// Galería del kit: solo en desarrollo. En producción la condición es falsa y Vite descarta el módulo.
const KitPage = import.meta.env.DEV ? lazy(() => import('./pages/dev/KitPage')) : null;

/**
 * Guards a route behind a module flag.
 * When the module is disabled by the SaaS admin, any attempt to access
 * the route directly (via URL) redirects to /pos.
 */
function ModuleRoute({ enabled, element }: { enabled: boolean; element: React.ReactElement }) {
  return enabled ? element : <Navigate to="/pos" replace />;
}

/**
 * Pantallas de vender. Si el dueño no vende en este dispositivo, llevan a Inicio: así entrar,
 * abrir la app instalada (`start_url` es /pos) y toda redirección a /pos caen en el mismo lugar.
 */
function SellRoute({ element }: { element: React.ReactElement }) {
  return useSellsHere() ? element : <Navigate to="/home" replace />;
}

/** Inicio reemplaza a Vender solo para el dueño que no vende aquí; al que vende lo lleva a Vender. */
function HomeRoute() {
  return useSellsHere() ? <Navigate to="/pos" replace /> : <HomePage />;
}

function AppRoutes() {
  const { ordersEnabled, cashEnabled, teamEnabled, branchesEnabled, kitchenEnabled, rafflesEnabled } =
    useSettingsStore();

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/terminos" element={<TermsPage />} />
      <Route path="/privacidad" element={<PrivacyPage />} />
      {KitPage && <Route path="/dev/kit" element={<Suspense fallback={null}><KitPage /></Suspense>} />}

      <Route element={<PrivateRoute />}>
        {/* Kitchen: fullscreen, no sidebar */}
        <Route
          path="/kitchen"
          element={<SellRoute element={<ModuleRoute enabled={kitchenEnabled} element={<KitchenPage />} />} />}
        />

        <Route element={<AppLayout />}>
          <Route path="/pos" element={<SellRoute element={<PosPage />} />} />

          <Route
            path="/orders"
            element={<ModuleRoute enabled={ordersEnabled} element={<OrdersPage />} />}
          />
          <Route
            path="/cash"
            element={<ModuleRoute enabled={cashEnabled} element={<CashPage />} />}
          />
          <Route path="/account"     element={<CashierAccountPage />} />
          <Route path="/mi-reporte" element={<CashierReportPage />} />

          <Route element={<OwnerRoute />}>
            <Route path="/home"      element={<HomeRoute />} />
            <Route path="/report"    element={<ReportPage />} />
            <Route
              path="/cash/history"
              element={<ModuleRoute enabled={cashEnabled} element={<CashHistoryPage />} />}
            />
            <Route path="/expenses"  element={<ExpensesPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route
              path="/raffles"
              element={<ModuleRoute enabled={rafflesEnabled} element={<RafflesPage />} />}
            />
            <Route
              path="/raffles/:id"
              element={<ModuleRoute enabled={rafflesEnabled} element={<RaffleDetailPage />} />}
            />
            <Route path="/products"  element={<ProductsPage />} />
            <Route path="/settings"  element={<SettingsPage />} />

            <Route
              path="/team"
              element={<ModuleRoute enabled={teamEnabled} element={<TeamPage />} />}
            />
            <Route
              path="/branches"
              element={<ModuleRoute enabled={branchesEnabled} element={<BranchesPage />} />}
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  useTheme();

  return (
    <AuthProvider>
      <SocketProvider>
        <ScrollToTop />
        <AppRoutes />
      </SocketProvider>
    </AuthProvider>
  );
}

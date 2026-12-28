import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import axios from 'axios';
import { authApi } from '../api/auth.api';
import { useSettingsStore, type ServerConfig } from '../store/settings.store';
import { getToken, setToken, clearToken, isRemembered, needsRenewal } from '../utils/token-storage';
import { OrderFlow } from '@pos/shared';
import type { UserRole, SaasPlan, PlanLimits, OrderNumberResetPeriod } from '@pos/shared';

interface TenantModules {
  ordersEnabled:           boolean;
  cashEnabled:             boolean;
  teamEnabled:             boolean;
  branchesEnabled:         boolean;
  kitchenEnabled:          boolean;
  rafflesEnabled:          boolean;
  orderNumberResetPeriod?: string;
  orderFlow?:             string;
  advancedReportsEnabled: boolean;
}

interface AuthUser {
  id:          string;
  name:        string;
  email:       string;
  role:        UserRole;
  tenantId:    string;
  tenantName:  string;
  branchId:    string | null;
  modules?:    TenantModules;
  plan?:       SaasPlan;
  planLimits?: PlanLimits;
}

/** Extended shape returned by GET /auth/me (includes branding fields). */
type AuthUserFull = AuthUser & {
  tenantAddress?: string | null;
  tenantPhone?:   string | null;
  tenantSlogan?:  string | null;
};

interface AuthContextType {
  user:             AuthUser | null;
  token:            string | null;
  isAuthenticated:  boolean;
  isLoading:        boolean;
  currentBranchId:  string | null;
  /** `null` = vista consolidada de todas las sucursales (solo OWNER, solo lectura). */
  setCurrentBranch: (id: string | null) => void;
  login:            (email: string, password: string, remember: boolean) => Promise<void>;
  logout:           () => void;
  refreshUser:      () => Promise<void>;
}

/**
 * Marca que el dueño eligió su vista de sucursal a mano. Sin esta marca, la
 * sucursal guardada vino de la auto-selección de cuando había una sola: al
 * aparecer la segunda hay que pasarlo al consolidado, o seguiría viendo los
 * números de un solo local creyendo que son los totales.
 */
export const BRANCH_PINNED_KEY = 'pos_branch_pinned';

/** Última sucursal elegida por cada dueño en este equipo: sobrevive a cerrar sesión. */
const lastBranchKey = (userId: string) => `pos_branch_last:${userId}`;

/** Reintento de la validación de sesión cuando falla la red o el servidor (no el token). */
const SESSION_RETRY_MS = 5_000;

/** Cada cuánto se revisa si el token pide renovarse, con la app abierta. */
const RENEWAL_CHECK_MS = 60 * 60 * 1000;

/** El servidor rechazó el token (vencido, usuario inactivo): la sesión ya no sirve. */
function isSessionRejected(err: unknown): boolean {
  const status = axios.isAxiosError(err) ? err.response?.status : undefined;
  return status === 401 || status === 403;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]           = useState<AuthUser | null>(null);
  const [token, setTokenState]    = useState<string | null>(() => getToken());
  const [isLoading, setIsLoading] = useState(true);
  const [currentBranchId, setCurrentBranchId] = useState<string | null>(
    () => localStorage.getItem('pos_branch'),
  );
  const navigate = useNavigate();
  const { applyServerConfig } = useSettingsStore();

  /** Applies user data + server-controlled store values after login / getMe. */
  const applyUser = useCallback((raw: AuthUser) => {
    const u = raw as AuthUserFull;
    setUser(u);

    if (u.branchId) {
      setCurrentBranchId(u.branchId);
    } else {
      setCurrentBranchId(localStorage.getItem('pos_branch'));
    }

    const config: ServerConfig = {
      ordersEnabled:          u.modules?.ordersEnabled          ?? true,
      cashEnabled:            u.modules?.cashEnabled            ?? true,
      teamEnabled:            u.modules?.teamEnabled            ?? true,
      branchesEnabled:        u.modules?.branchesEnabled        ?? true,
      // Al momento no hay preparación: la Cocina se apaga aunque el plan la incluya.
      kitchenEnabled:         (u.modules?.kitchenEnabled ?? false) && u.modules?.orderFlow !== OrderFlow.COUNTER,
      rafflesEnabled:         u.modules?.rafflesEnabled         ?? false,
      advancedReportsEnabled: u.modules?.advancedReportsEnabled ?? false,
      orderNumberResetPeriod: u.modules?.orderNumberResetPeriod as OrderNumberResetPeriod | undefined,
      orderFlow:              (u.modules?.orderFlow as OrderFlow | undefined) ?? OrderFlow.KITCHEN,
      businessAddress:        u.tenantAddress ?? '',
      businessPhone:          u.tenantPhone   ?? '',
      receiptSlogan:          u.tenantSlogan  ?? '',
      plan:                   u.plan,
      planLimits:             u.planLimits,
    };
    applyServerConfig(config);
  }, [applyServerConfig]);

  // Validar la sesión guardada. Solo un rechazo del servidor (401/403) la cierra: sin red o con
  // el backend caído, la sesión sigue siendo válida. Desde que la app es PWA abre sin conexión,
  // y cerrar sesión ante cualquier error deslogueaba al cajero en cada corte de internet.
  useEffect(() => {
    const stored = getToken();
    if (!stored) { setIsLoading(false); return; }

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const load = () => {
      authApi
        .getMe()
        .then((u) => {
          if (cancelled) return;
          applyUser(u);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (isSessionRejected(err)) {
            clearToken();
            setTokenState(null);
            setIsLoading(false);
            return;
          }
          retryTimer = setTimeout(load, SESSION_RETRY_MS);
        });
    };

    const retryNow = () => { clearTimeout(retryTimer); load(); };

    load();
    window.addEventListener('online', retryNow);
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      window.removeEventListener('online', retryNow);
    };
  }, [applyUser]);

  // Renovar el token mientras se usa la app: al validar la sesión, cada hora y al volver a
  // primer plano (en el iPhone los temporizadores se pausan con la app en segundo plano).
  // Así una sesión recordada solo vence tras 30 días sin abrir la app. Si falla, no se cierra
  // nada: el token actual sigue valiendo y se reintenta en la próxima revisión.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let renewing = false;
    const renew = () => {
      const current = getToken();
      if (renewing || !current || !needsRenewal(current)) return;
      renewing = true;
      const remember = isRemembered();
      authApi.refresh(remember)
        .then(({ accessToken }) => {
          // Si cerró sesión mientras tanto, no revivirla.
          if (getToken() === null) return;
          setToken(accessToken, remember);
          setTokenState(accessToken);
        })
        .catch(() => {})
        .finally(() => { renewing = false; });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') renew(); };

    renew();
    const timer = setInterval(renew, RENEWAL_CHECK_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]);

  const setCurrentBranch = useCallback((id: string | null) => {
    if (id === null) localStorage.removeItem('pos_branch');
    else             localStorage.setItem('pos_branch', id);
    setCurrentBranchId(id);
  }, []);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const res = await authApi.login({ email, password, remember });
    const last = localStorage.getItem(lastBranchKey(res.user.id));
    if (last && !localStorage.getItem('pos_branch')) {
      localStorage.setItem('pos_branch', last);
      localStorage.setItem(BRANCH_PINNED_KEY, '1');
    }
    setToken(res.accessToken, remember);
    setTokenState(res.accessToken);
    applyUser(res.user as AuthUser);
    navigate('/pos');
  }, [navigate, applyUser]);

  const refreshingRef = useRef(false);
  const refreshUser = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const u = await authApi.getMe();
      applyUser(u as AuthUser);
    } catch {
      // Silently ignore — token may have expired; don't force logout on background refresh
    } finally {
      refreshingRef.current = false;
    }
  }, [applyUser]);

  const logout = useCallback(() => {
    clearToken();
    const chosen = localStorage.getItem(BRANCH_PINNED_KEY) === '1' ? localStorage.getItem('pos_branch') : null;
    if (userId && chosen) localStorage.setItem(lastBranchKey(userId), chosen);
    localStorage.removeItem('pos_branch');
    localStorage.removeItem(BRANCH_PINNED_KEY);
    setTokenState(null);
    setUser(null);
    setCurrentBranchId(null);
    navigate('/login');
  }, [navigate, userId]);

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated: !!user,
      isLoading,
      currentBranchId,
      setCurrentBranch,
      login,
      logout,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

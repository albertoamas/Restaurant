/**
 * Dónde vive el token de sesión. Con "Recordar sesión" va a `localStorage` (sobrevive a cerrar
 * la app); sin recordar, a `sessionStorage` (se va al cerrarla). Cuánto dura lo decide el
 * servidor en el propio token (`exp`): 30 días recordado, 24 h si no, y se renueva con el uso
 * (`useSessionRenewal`). Acá no hay un plazo propio que pueda contradecir al del token.
 */
const KEY = 'pos_token';
/** Plazo local de la versión anterior: se borra al leer. */
const LEGACY_EXPIRY_KEY = 'pos_token_expiry';

/** Renovar cuando el token tiene más de 12 h: un día de uso continuo nunca lo deja vencer. */
const RENEW_AFTER_MS = 12 * 60 * 60 * 1000;

interface TokenTimes { iat?: number; exp?: number }

function readTimes(token: string): TokenTimes | null {
  try {
    const part = token.split('.')[1];
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json) as TokenTimes;
  } catch {
    return null;
  }
}

/** Vencido según su propio `exp`. Un token ilegible lo juzga el servidor. */
export function isTokenExpired(token: string, now = Date.now()): boolean {
  const exp = readTimes(token)?.exp;
  return typeof exp === 'number' && exp * 1000 <= now;
}

export function needsRenewal(token: string, now = Date.now()): boolean {
  const iat = readTimes(token)?.iat;
  return typeof iat === 'number' && now - iat * 1000 >= RENEW_AFTER_MS;
}

export function setToken(token: string, remember: boolean): void {
  localStorage.removeItem(LEGACY_EXPIRY_KEY);
  if (remember) {
    localStorage.setItem(KEY, token);
    sessionStorage.removeItem(KEY);
  } else {
    sessionStorage.setItem(KEY, token);
    localStorage.removeItem(KEY);
  }
}

/** La sesión se eligió recordar (el token está en `localStorage`). */
export const isRemembered = () => localStorage.getItem(KEY) !== null;

export function getToken(): string | null {
  localStorage.removeItem(LEGACY_EXPIRY_KEY);
  const token = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
  if (token && isTokenExpired(token)) {
    clearToken();
    return null;
  }
  return token;
}

export function clearToken(): void {
  localStorage.removeItem(KEY);
  localStorage.removeItem(LEGACY_EXPIRY_KEY);
  sessionStorage.removeItem(KEY);
}

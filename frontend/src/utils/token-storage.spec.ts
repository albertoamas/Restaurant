import { describe, it, expect, beforeEach } from 'vitest';
import { clearToken, getToken, isRemembered, isTokenExpired, needsRenewal, setToken } from './token-storage';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 3, 12);

/** JWT sin firma válida: solo importan `iat` y `exp`. */
function jwt(iatMs: number, ttlMs: number): string {
  const body = btoa(JSON.stringify({ sub: 'u1', iat: iatMs / 1000, exp: (iatMs + ttlMs) / 1000 }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `eyJhbGciOiJIUzI1NiJ9.${body}.firma`;
}

describe('token-storage', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it('recordada va a localStorage; sin recordar, a sessionStorage', () => {
    setToken(jwt(Date.now(), 30 * 24 * HOUR), true);
    expect(isRemembered()).toBe(true);
    setToken(jwt(Date.now(), 24 * HOUR), false);
    expect(isRemembered()).toBe(false);
    expect(sessionStorage.getItem('pos_token')).not.toBeNull();
  });

  it('la duración la pone el token, no un plazo local', () => {
    // El bug: el plazo local era 30 días pero el token vencía a las 24 h.
    expect(isTokenExpired(jwt(NOW - 25 * HOUR, 24 * HOUR), NOW)).toBe(true);
    expect(isTokenExpired(jwt(NOW - 25 * HOUR, 30 * 24 * HOUR), NOW)).toBe(false);
  });

  it('un token vencido no se entrega y se borra', () => {
    setToken(jwt(Date.now() - 48 * HOUR, 24 * HOUR), true);
    expect(getToken()).toBeNull();
    expect(localStorage.getItem('pos_token')).toBeNull();
  });

  it('borra el plazo local de la versión anterior', () => {
    localStorage.setItem('pos_token_expiry', '1');
    localStorage.setItem('pos_token', jwt(Date.now(), 30 * 24 * HOUR));
    expect(getToken()).not.toBeNull();
    expect(localStorage.getItem('pos_token_expiry')).toBeNull();
  });

  it('se renueva pasadas 12 h desde que se emitió', () => {
    expect(needsRenewal(jwt(NOW - 11 * HOUR, 30 * 24 * HOUR), NOW)).toBe(false);
    expect(needsRenewal(jwt(NOW - 13 * HOUR, 30 * 24 * HOUR), NOW)).toBe(true);
  });

  it('un token ilegible no se da por vencido: lo juzga el servidor', () => {
    expect(isTokenExpired('no-es-un-jwt')).toBe(false);
    expect(needsRenewal('no-es-un-jwt')).toBe(false);
  });

  it('clearToken borra las dos ubicaciones', () => {
    setToken(jwt(Date.now(), HOUR), true);
    sessionStorage.setItem('pos_token', 'x');
    clearToken();
    expect(getToken()).toBeNull();
  });
});

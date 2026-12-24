export const API_PORT     = 3100;
export const WEB_PORT     = 5273;
export const API_URL      = `http://localhost:${API_PORT}/api/v1`;
export const ADMIN_SECRET = 'admin-solo-para-pruebas';
/** Otra base del mismo servidor que usan las pruebas de integración: pueden correr a la vez. */
export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://pos_user:pos_password@127.0.0.1:5434/pos_e2e_test?schema=public';

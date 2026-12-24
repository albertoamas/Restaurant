/** Base desechable de `docker-compose --profile test`. En CI la define el workflow. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://pos_user:pos_password@127.0.0.1:5434/pos_test?schema=public';

// Estas pruebas crean y borran negocios. El nombre de la base es el seguro contra apuntar a otra.
if (!new URL(TEST_DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL debe apuntar a una base cuyo nombre termine en "_test"');
}

process.env.DATABASE_URL   = TEST_DATABASE_URL;
process.env.JWT_SECRET     = 'secreto-solo-para-pruebas';
process.env.JWT_EXPIRATION = '1h';
process.env.ADMIN_SECRET   = 'admin-solo-para-pruebas';
process.env.NODE_ENV       = 'test';

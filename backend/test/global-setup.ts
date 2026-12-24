import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { TEST_DATABASE_URL } from './env';

/** Aplica las migraciones igual que el contenedor de producción al arrancar. */
export default function globalSetup(): void {
  try {
    execSync('npx prisma migrate deploy', {
      cwd: join(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(`No se pudo preparar la base de pruebas. ¿Corriste "pnpm test:db:up"?\n${stdout ?? ''}${stderr ?? ''}`);
  }
}

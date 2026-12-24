import type { Config } from 'jest';

/**
 * Pruebas de integración: la API completa contra un PostgreSQL real, con las migraciones de
 * producción. Cubren lo que un mock no puede: el SQL, los guards y las carreras entre peticiones.
 * Requieren `pnpm test:db:up`. Van en serie: comparten la base.
 */
const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'test',
  testRegex: '.*\\.int-spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }] },
  moduleNameMapper: { '^@pos/shared$': '<rootDir>/../../packages/shared/dist' },
  testEnvironment: 'node',
  globalSetup: '<rootDir>/global-setup.ts',
  setupFiles: ['<rootDir>/env.ts'],
  maxWorkers: 1,
  testTimeout: 30_000,
};

export default config;

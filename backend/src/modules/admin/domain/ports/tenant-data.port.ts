import { DeletedTenantDto, TenantDataSummaryDto } from '@pos/shared';

export const TENANT_DATA_PORT = 'TenantDataPort';

/** Por qué no se borró nada. */
export type WipeRefusal = 'NOT_FOUND' | 'WRONG_NAME' | 'STILL_ACTIVE' | 'SHARED_DATA';

export interface RemovedFiles {
  /** Fotos de antes de que cada negocio tuviera su carpeta: hay que borrarlas una por una. */
  loose: string[];
  /** Fotos de este negocio que también usa otro: no se borran. */
  keep: string[];
}

/** Borrado de los datos de un negocio. Cada operación es una sola transacción: todo o nada. */
export interface TenantDataPort {
  summary(tenantId: string): Promise<TenantDataSummaryDto | null>;
  /** Borra la operación (ventas, cajas, gastos, sorteos) y conserva catálogo, equipo y configuración. */
  reset(tenantId: string, confirmName: string, customers: boolean): Promise<WipeRefusal | null>;
  /** Borra el negocio entero. Solo si está suspendido. Conserva sus mensualidades sin datos personales. */
  remove(tenantId: string, confirmName: string): Promise<WipeRefusal | RemovedFiles>;
  listDeleted(): Promise<DeletedTenantDto[]>;
}

import { CashSession } from '../entities/cash-session.entity';

export interface CashSessionRepositoryPort {
  save(session: CashSession): Promise<CashSession>;
  /** Guarda el cierre solo si la caja sigue abierta. `null` si otro la cerró antes. */
  close(session: CashSession): Promise<CashSession | null>;
  findOpenByBranch(tenantId: string, branchId: string): Promise<CashSession | null>;
  findById(id: string, tenantId: string): Promise<CashSession | null>;
  findByBranch(tenantId: string, branchId: string, limit?: number): Promise<CashSession[]>;
  /** Turnos cerrados de la sucursal, del más reciente al más antiguo, y cuántos hay en total. */
  findClosedPage(tenantId: string, branchId: string, limit: number, offset: number): Promise<{ items: CashSession[]; total: number }>;
  /** Nombre de cada usuario del tenant por id; un id que ya no existe no aparece. */
  userNames(tenantId: string, ids: string[]): Promise<Map<string, string>>;
  /** Efectivo cobrado desde `from`, por la fecha del cobro (el pedido puede ser de un turno anterior). */
  getCashSalesDuringSession(tenantId: string, branchId: string, from: Date): Promise<number>;
}

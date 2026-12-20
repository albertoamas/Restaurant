import { CashSession } from '../entities/cash-session.entity';

export interface CashSessionRepositoryPort {
  save(session: CashSession): Promise<CashSession>;
  findOpenByBranch(tenantId: string, branchId: string): Promise<CashSession | null>;
  findById(id: string, tenantId: string): Promise<CashSession | null>;
  findByBranch(tenantId: string, branchId: string, limit?: number): Promise<CashSession[]>;
  /** Turnos cerrados de la sucursal, del más reciente al más antiguo, y cuántos hay en total. */
  findClosedPage(tenantId: string, branchId: string, limit: number, offset: number): Promise<{ items: CashSession[]; total: number }>;
  /** Nombre de cada usuario del tenant por id; un id que ya no existe no aparece. */
  userNames(tenantId: string, ids: string[]): Promise<Map<string, string>>;
  getCashSalesDuringSession(tenantId: string, branchId: string, from: Date): Promise<number>;
}

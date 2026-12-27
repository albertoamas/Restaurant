import { User } from '../entities/user.entity';

export interface UserRepositoryPort {
  findById(id: string, tenantId: string): Promise<User | null>;
  findByIdGlobal(id: string): Promise<User | null>;
  /** De todos los negocios y sin distinguir mayúsculas. Hoy es una como mucho; de antes puede haber repetidas. */
  findAllByEmail(email: string): Promise<User[]>;
  findAllByTenant(tenantId: string): Promise<User[]>;
  countCashiersByTenant(tenantId: string): Promise<number>;
  save(user: User): Promise<User>;
  updatePassword(userId: string, tenantId: string, newPasswordHash: string): Promise<void>;
  updatePasswordAdmin(userId: string, newPasswordHash: string): Promise<void>;
  updateProfile(userId: string, tenantId: string, data: { name?: string; email?: string }): Promise<User>;
  updateBranch(userId: string, tenantId: string, branchId: string | null): Promise<void>;
}

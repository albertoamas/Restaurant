import { OptionGroup } from '../entities/option-group.entity';

export const OPTION_GROUP_REPOSITORY_PORT = 'OptionGroupRepositoryPort';

export interface OptionGroupRepositoryPort {
  /** Con todas sus opciones, apagadas incluidas. Primero la lista más antigua. */
  findAllByTenant(tenantId: string): Promise<OptionGroup[]>;
  findById(id: string, tenantId: string): Promise<OptionGroup | null>;
  create(group: OptionGroup): Promise<OptionGroup>;
  /** `null` si la borraron mientras se editaba. */
  update(group: OptionGroup): Promise<OptionGroup | null>;
  /** Los productos dejan de pedirla; los pedidos guardan el nombre y no cambian. */
  delete(id: string, tenantId: string): Promise<boolean>;
}

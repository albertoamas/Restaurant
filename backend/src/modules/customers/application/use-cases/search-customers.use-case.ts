import { Inject, Injectable } from '@nestjs/common';
import { CustomerSearchResult } from '@pos/shared';
import { CustomerRepositoryPort, CUSTOMER_REPOSITORY_PORT } from '../../domain/ports/customer-repository.port';

/** Cuántos clientes recientes se muestran al abrir el buscador. */
export const RECENT_LIMIT = 8;

@Injectable()
export class SearchCustomersUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY_PORT)
    private readonly repo: CustomerRepositoryPort,
  ) {}

  /**
   * Sin texto devuelve los últimos clientes que compraron (los que el cajero elige sin escribir).
   * Con una sola letra, nada: todavía no se puede buscar. Nunca la lista completa.
   */
  async execute(q: string, tenantId: string): Promise<CustomerSearchResult[]> {
    const term = (q ?? '').trim();
    if (term.length === 0) return this.repo.recent(tenantId, RECENT_LIMIT);
    if (term.length < 2) return [];
    return this.repo.search(term, tenantId);
  }
}

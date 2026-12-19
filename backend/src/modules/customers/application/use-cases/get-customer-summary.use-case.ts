import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerSummaryDto } from '@pos/shared';
import { CustomerRepositoryPort, CUSTOMER_REPOSITORY_PORT } from '../../domain/ports/customer-repository.port';

const round2 = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class GetCustomerSummaryUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY_PORT)
    private readonly repo: CustomerRepositoryPort,
  ) {}

  async execute(id: string, tenantId: string): Promise<CustomerSummaryDto> {
    const f = await this.repo.historyFigures(id, tenantId);
    if (!f) throw new NotFoundException('Cliente no encontrado');

    // Un cliente cargado después de su primera compra (pedidos viejos asignados a mano) es cliente
    // desde esa compra, no desde que se lo registró.
    const since = f.firstOrderAt && f.firstOrderAt < f.createdAt ? f.firstOrderAt : f.createdAt;

    return {
      customerId:      id,
      customerSince:   since.toISOString(),
      averageTicket:   f.purchaseCount > 0 ? round2(f.totalSpent / f.purchaseCount) : null,
      favoriteProduct: f.purchaseCount > 0 ? f.favoriteProduct : null,
    };
  }
}

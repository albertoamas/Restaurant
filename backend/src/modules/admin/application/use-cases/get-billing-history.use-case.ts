import { Inject, Injectable } from '@nestjs/common';
import { TenantBillingHistoryDto } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { snapshotOrFail } from '../billing-view';

/** Mensajes que muestra la ficha: alcanza para ver los últimos meses. */
const MESSAGES_SHOWN = 30;

/** Pagos y mensajes de un negocio en un solo pedido (el panel admite pocos por minuto). */
@Injectable()
export class GetBillingHistoryUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(tenantId: string): Promise<TenantBillingHistoryDto> {
    await snapshotOrFail(this.repo, tenantId);
    const [payments, messages] = await Promise.all([
      this.repo.listPayments(tenantId),
      this.repo.listMessages(tenantId, MESSAGES_SHOWN),
    ]);
    return { payments, messages };
  }
}

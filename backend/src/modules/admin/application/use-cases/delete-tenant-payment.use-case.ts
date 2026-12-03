import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantBillingDto } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { billingToday, snapshotOrFail, toBillingDto } from '../billing-view';

/** Borra un pago cargado por error: el mes vuelve a figurar como adeudado. */
@Injectable()
export class DeleteTenantPaymentUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(tenantId: string, paymentId: string): Promise<TenantBillingDto> {
    const deleted = await this.repo.deletePayment(tenantId, paymentId);
    if (!deleted) throw new NotFoundException('Pago no encontrado');
    return toBillingDto(await snapshotOrFail(this.repo, tenantId), billingToday());
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { TenantPaymentDto } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { snapshotOrFail } from '../billing-view';

@Injectable()
export class ListTenantPaymentsUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(tenantId: string): Promise<TenantPaymentDto[]> {
    await snapshotOrFail(this.repo, tenantId);
    return this.repo.listPayments(tenantId);
  }
}

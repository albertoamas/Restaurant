import { Inject, Injectable } from '@nestjs/common';
import { TenantBillingDto } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { billingToday, toBillingDto } from '../billing-view';

@Injectable()
export class ListBillingUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(): Promise<TenantBillingDto[]> {
    const today = billingToday();
    return (await this.repo.findAll()).map((s) => toBillingDto(s, today));
  }
}

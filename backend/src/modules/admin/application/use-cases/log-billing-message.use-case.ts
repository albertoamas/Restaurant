import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { LogBillingMessageRequest, TenantBillingMessageDto } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { snapshotOrFail } from '../billing-view';

/** Anota que el admin abrió (o copió) un mensaje de cobro: la ficha lo marca como enviado. */
@Injectable()
export class LogBillingMessageUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(tenantId: string, input: LogBillingMessageRequest): Promise<TenantBillingMessageDto> {
    if ((input.periodYear === undefined) !== (input.periodMonth === undefined)) {
      throw new BadRequestException('El mes del mensaje necesita año y mes');
    }
    await snapshotOrFail(this.repo, tenantId);
    return this.repo.createMessage({
      tenantId,
      type:        input.type,
      periodYear:  input.periodYear ?? null,
      periodMonth: input.periodMonth ?? null,
    });
  }
}

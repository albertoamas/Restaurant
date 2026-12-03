import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { TenantBillingDto, UpdateTenantBillingRequest } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { normalizeWhatsapp } from '../../domain/whatsapp';
import { billingToday, snapshotOrFail, toBillingDto } from '../billing-view';

@Injectable()
export class UpdateTenantBillingUseCase {
  constructor(@Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort) {}

  async execute(tenantId: string, input: UpdateTenantBillingRequest): Promise<TenantBillingDto> {
    const whatsapp = normalizeWhatsapp(input.whatsapp);
    if (whatsapp === 'invalid') {
      throw new BadRequestException('El WhatsApp debe tener 8 dígitos o incluir el código de país, ej. 59171234567');
    }
    await snapshotOrFail(this.repo, tenantId);
    await this.repo.saveConfig(tenantId, {
      contactName:     input.contactName?.trim() || null,
      whatsapp,
      monthlyAmountBs: input.customAmountBs,
      dueDay:          input.dueDay,
      startYear:       input.startYear,
      startMonth:      input.startMonth,
    });
    return toBillingDto(await snapshotOrFail(this.repo, tenantId), billingToday());
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { TenantDataSummaryDto } from '@pos/shared';
import { TENANT_DATA_PORT, TenantDataPort } from '../../domain/ports/tenant-data.port';
import { wipeError } from '../tenant-wipe-errors';

@Injectable()
export class GetTenantDataUseCase {
  constructor(@Inject(TENANT_DATA_PORT) private readonly data: TenantDataPort) {}

  async execute(tenantId: string): Promise<TenantDataSummaryDto> {
    const summary = await this.data.summary(tenantId);
    if (!summary) throw wipeError('NOT_FOUND');
    return summary;
  }
}

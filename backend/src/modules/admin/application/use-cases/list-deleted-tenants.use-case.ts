import { Inject, Injectable } from '@nestjs/common';
import { DeletedTenantDto } from '@pos/shared';
import { TENANT_DATA_PORT, TenantDataPort } from '../../domain/ports/tenant-data.port';

@Injectable()
export class ListDeletedTenantsUseCase {
  constructor(@Inject(TENANT_DATA_PORT) private readonly data: TenantDataPort) {}

  execute(): Promise<DeletedTenantDto[]> {
    return this.data.listDeleted();
  }
}

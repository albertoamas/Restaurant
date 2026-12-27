import { Inject, Injectable, Logger } from '@nestjs/common';
import { ActiveSessionService } from '../../../auth/application/services/active-session.service';
import { EventsService } from '../../../events/events.service';
import { TenantFilesService } from '../../../upload/application/tenant-files.service';
import { TENANT_DATA_PORT, TenantDataPort } from '../../domain/ports/tenant-data.port';
import { DeleteTenantDto } from '../dto/tenant-data.dto';
import { wipeError } from '../tenant-wipe-errors';

@Injectable()
export class DeleteTenantUseCase {
  private readonly logger = new Logger(DeleteTenantUseCase.name);

  constructor(
    @Inject(TENANT_DATA_PORT) private readonly data: TenantDataPort,
    private readonly files: TenantFilesService,
    private readonly activeSession: ActiveSessionService,
    private readonly events: EventsService,
  ) {}

  async execute(tenantId: string, dto: DeleteTenantDto): Promise<{ photosDeleted: boolean }> {
    const result = await this.data.remove(tenantId, dto.confirmName);
    if (typeof result === 'string') throw wipeError(result);

    this.activeSession.forgetTenant(tenantId);
    this.events.disconnectTenant(tenantId);

    // Las fotos van al final: un archivo no se recupera si la base se arrepiente.
    try {
      await this.files.removeAll(tenantId, result);
      return { photosDeleted: true };
    } catch (err) {
      this.logger.error(`Quedaron fotos sin borrar en uploads/${tenantId}: ${String(err)}`);
      return { photosDeleted: false };
    }
  }
}

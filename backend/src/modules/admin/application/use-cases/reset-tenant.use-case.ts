import { Inject, Injectable } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { EventsService } from '../../../events/events.service';
import { TENANT_DATA_PORT, TenantDataPort } from '../../domain/ports/tenant-data.port';
import { ResetTenantDto } from '../dto/tenant-data.dto';
import { wipeError } from '../tenant-wipe-errors';

/** Borra las ventas de prueba de un negocio que recién empieza y conserva lo que ya configuró. */
@Injectable()
export class ResetTenantUseCase {
  constructor(
    @Inject(TENANT_DATA_PORT) private readonly data: TenantDataPort,
    private readonly events: EventsService,
  ) {}

  async execute(tenantId: string, dto: ResetTenantDto): Promise<void> {
    const refusal = await this.data.reset(tenantId, dto.confirmName, dto.customers);
    if (refusal) throw wipeError(refusal);
    // Las pantallas abiertas todavía muestran lo borrado: que vuelvan a pedir todo.
    this.events.emitToTenant(tenantId, SOCKET_EVENTS.TENANT_DATA_RESET, {});
  }
}

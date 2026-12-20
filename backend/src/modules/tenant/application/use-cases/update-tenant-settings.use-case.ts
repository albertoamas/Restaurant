import { Inject, Injectable, Optional } from '@nestjs/common';
import { OrderFlow, SOCKET_EVENTS } from '@pos/shared';
import { TenantRepositoryPort } from '../../domain/ports/tenant-repository.port';
import { Tenant } from '../../domain/entities/tenant.entity';
import { UpdateTenantSettingsDto } from '../dto/update-tenant-settings.dto';
import { EventsService } from '../../../events/events.service';
import { getBoliviaTodayBoundsISO } from '../../../../common/utils/timezone.util';

/** Inicio del día de hoy en Bolivia: el cambio de modo solo toca los pedidos de hoy. */
const startOfToday = () => new Date(getBoliviaTodayBoundsISO().start);

@Injectable()
export class UpdateTenantSettingsUseCase {
  constructor(
    @Inject('TenantRepositoryPort')
    private readonly tenantRepo: TenantRepositoryPort,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async execute(tenantId: string, dto: UpdateTenantSettingsDto): Promise<Tenant> {
    const before = dto.orderFlow !== undefined ? await this.tenantRepo.findById(tenantId) : null;
    const flowChanged = before !== null && before.orderFlow !== dto.orderFlow;

    // Pasar a "al momento" entrega lo de hoy que estaba sin entregar: si no, quedaría pendiente,
    // porque en ese modo no hay Cocina ni botones de fase. Volver a "con preparación" no toca
    // nada: solo los pedidos nuevos nacen pendientes.
    if (flowChanged && dto.orderFlow === OrderFlow.COUNTER) {
      await this.tenantRepo.deliverOpenOrders(tenantId, startOfToday());
    }

    const tenant = await this.tenantRepo.updateSettings(tenantId, dto);

    // Cada dispositivo relee /auth/me (menú sin Cocina, Pedidos en el otro modo) y sus pedidos.
    if (flowChanged) {
      this.eventsService?.emitToTenant(tenantId, SOCKET_EVENTS.TENANT_MODULES_UPDATED, {});
    }
    return tenant;
  }

  countOpenOrders(tenantId: string): Promise<number> {
    return this.tenantRepo.countOpenOrders(tenantId, startOfToday());
  }
}

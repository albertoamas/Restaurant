import { mock, MockProxy } from 'jest-mock-extended';
import { OrderFlow, SOCKET_EVENTS } from '@pos/shared';
import { UpdateTenantSettingsUseCase } from './update-tenant-settings.use-case';
import { TenantRepositoryPort } from '../../domain/ports/tenant-repository.port';
import { Tenant } from '../../domain/entities/tenant.entity';
import { EventsService } from '../../../events/events.service';

const TENANT_ID = 'tenant-1';
const tenantWith = (orderFlow: OrderFlow) => ({ orderFlow }) as Tenant;

describe('UpdateTenantSettingsUseCase: cómo salen los pedidos', () => {
  let useCase: UpdateTenantSettingsUseCase;
  let repo: MockProxy<TenantRepositoryPort>;
  let events: MockProxy<EventsService>;

  beforeEach(() => {
    repo   = mock<TenantRepositoryPort>();
    events = mock<EventsService>();
    useCase = new UpdateTenantSettingsUseCase(repo, events);
    repo.updateSettings.mockResolvedValue(tenantWith(OrderFlow.COUNTER));
  });

  it('pasar a "al momento" entrega los pedidos de hoy sin entregar y avisa a los dispositivos', async () => {
    repo.findById.mockResolvedValue(tenantWith(OrderFlow.KITCHEN));

    await useCase.execute(TENANT_ID, { orderFlow: OrderFlow.COUNTER });

    expect(repo.deliverOpenOrders).toHaveBeenCalledWith(TENANT_ID, expect.any(Date));
    const since = repo.deliverOpenOrders.mock.calls[0][1];
    expect(Date.now() - since.getTime()).toBeLessThanOrEqual(24 * 60 * 60 * 1000);
    expect(events.emitToTenant).toHaveBeenCalledWith(TENANT_ID, SOCKET_EVENTS.TENANT_MODULES_UPDATED, {});
  });

  it('volver a "con preparación" no toca los pedidos', async () => {
    repo.findById.mockResolvedValue(tenantWith(OrderFlow.COUNTER));

    await useCase.execute(TENANT_ID, { orderFlow: OrderFlow.KITCHEN });

    expect(repo.deliverOpenOrders).not.toHaveBeenCalled();
    expect(events.emitToTenant).toHaveBeenCalled();
  });

  it('guardar el mismo modo no entrega nada ni avisa', async () => {
    repo.findById.mockResolvedValue(tenantWith(OrderFlow.COUNTER));

    await useCase.execute(TENANT_ID, { orderFlow: OrderFlow.COUNTER });

    expect(repo.deliverOpenOrders).not.toHaveBeenCalled();
    expect(events.emitToTenant).not.toHaveBeenCalled();
  });

  it('otros ajustes no leen el tenant ni tocan pedidos', async () => {
    await useCase.execute(TENANT_ID, { receiptSlogan: 'Gracias' });

    expect(repo.findById).not.toHaveBeenCalled();
    expect(repo.deliverOpenOrders).not.toHaveBeenCalled();
    expect(repo.updateSettings).toHaveBeenCalledWith(TENANT_ID, { receiptSlogan: 'Gracias' });
  });
});

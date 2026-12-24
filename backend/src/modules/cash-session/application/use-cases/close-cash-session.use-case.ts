import { ConflictException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { CashSession } from '../../domain/entities/cash-session.entity';
import { CashSessionRepositoryPort } from '../../domain/ports/cash-session-repository.port';
import { EventsService } from '../../../events/events.service';
import { MetricsService } from '../../../../common/metrics/metrics.service';
import { BranchAccessService } from '../../../branch/application/services/branch-access.service';
import { CloseCashSessionDto } from '../dto/close-cash-session.dto';

@Injectable()
export class CloseCashSessionUseCase {
  constructor(
    @Inject('CashSessionRepositoryPort')
    private readonly repo: CashSessionRepositoryPort,
    private readonly branchAccess: BranchAccessService,
    @Optional() private readonly eventsService?: EventsService,
    @Optional() private readonly metricsService?: MetricsService,
  ) {}

  async execute(tenantId: string, branchId: string, userId: string, dto: CloseCashSessionDto): Promise<CashSession> {
    // Solo verifica pertenencia al tenant, no assertUsable: cerrar caja debe
    // seguir siendo posible aunque la sucursal esté (o se esté) desactivando —
    // de hecho ToggleBranchUseCase exige la caja cerrada antes de desactivar.
    await this.branchAccess.assertBelongsToTenant(branchId, tenantId);

    const session = await this.repo.findOpenByBranch(tenantId, branchId);
    if (!session) {
      throw new NotFoundException('No hay caja abierta para esta sucursal');
    }

    const cashSales = await this.repo.getCashSalesDuringSession(tenantId, branchId, session.openedAt);
    session.close(userId, dto.closingAmount, cashSales, dto.notes);

    const saved = await this.repo.close(session);
    if (!saved) throw new ConflictException('Otra persona acaba de cerrar esta caja');
    this.eventsService?.emitToBranch(tenantId, saved.branchId, SOCKET_EVENTS.CASH_CLOSED, saved);
    this.metricsService?.recordCashSessionClosed();
    return saved;
  }
}

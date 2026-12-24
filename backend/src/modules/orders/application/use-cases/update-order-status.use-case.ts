import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { OrderStatus, SOCKET_EVENTS } from '@pos/shared';
import { Order } from '../../domain/entities/order.entity';
import { OrderRepositoryPort } from '../../domain/ports/order-repository.port';
import { EventsService } from '../../../events/events.service';
import { toRaffleTicketSnapshot } from '../raffle-ticket-snapshot';
import { RaffleAutoTicketService } from '../../../raffles/application/services/raffle-auto-ticket.service';

@Injectable()
export class UpdateOrderStatusUseCase {
  private readonly logger = new Logger(UpdateOrderStatusUseCase.name);

  constructor(
    @Inject('OrderRepositoryPort')
    private readonly orderRepository: OrderRepositoryPort,
    @Optional() private readonly eventsService?: EventsService,
    @Optional() private readonly raffleAutoTicket?: RaffleAutoTicketService,
  ) {}

  /** `cancellation`: quién anula y por qué. Solo se guarda al pasar a CANCELLED. */
  async execute(
    id: string,
    tenantId: string,
    newStatus: OrderStatus,
    cancellation?: { by: string; reason?: string },
  ): Promise<Order> {
    const order = await this.orderRepository.findById(id, tenantId);

    if (!order) {
      throw new NotFoundException('Pedido no encontrado');
    }

    const from = order.status;
    try {
      order.updateStatus(newStatus);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    const saved = await this.orderRepository.updateStatus(
      id,
      tenantId,
      from,
      newStatus,
      newStatus === OrderStatus.CANCELLED && cancellation
        ? { by: cancellation.by, reason: cancellation.reason?.trim() || null }
        : undefined,
    );
    if (!saved) {
      throw new ConflictException('Otra persona acaba de cambiar este pedido. Revísalo e intenta de nuevo.');
    }
    this.eventsService?.emitToBranch(tenantId, saved.branchId, SOCKET_EVENTS.ORDER_UPDATED, saved);

    if (newStatus === OrderStatus.CANCELLED) {
      await this.raffleAutoTicket?.syncOrder(tenantId, toRaffleTicketSnapshot(saved));
    }

    return saved;
  }
}

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { OrderStatus, OrderType, PaymentMethod } from '@pos/shared';
import { UpdateOrderStatusUseCase } from './update-order-status.use-case';
import { OrderRepositoryPort } from '../../domain/ports/order-repository.port';
import { EventsService } from '../../../events/events.service';
import { RaffleAutoTicketService } from '../../../raffles/application/services/raffle-auto-ticket.service';
import { Order } from '../../domain/entities/order.entity';
import { OrderItem } from '../../domain/entities/order-item.entity';

function makeOrder(status: OrderStatus = OrderStatus.PENDING): Order {
  const order = Order.create({
    tenantId:      'tenant-1',
    branchId:      'branch-1',
    orderNumber:   1,
    type:          OrderType.DINE_IN,
    paymentMethod: null,
    payments:      [],
    items: [OrderItem.create({ orderId: 'o1', productId: 'p1', productName: 'Burger', quantity: 1, unitPrice: 30 })],
    createdBy: 'user-1',
  });
  // Advance to desired status without going through the entity API
  (order as any).status = status;
  return order;
}

describe('UpdateOrderStatusUseCase', () => {
  let useCase: UpdateOrderStatusUseCase;
  let orderRepo: MockProxy<OrderRepositoryPort>;
  let eventsService: MockProxy<EventsService>;
  let raffleAutoTicket: MockProxy<RaffleAutoTicketService>;

  beforeEach(() => {
    orderRepo        = mock<OrderRepositoryPort>();
    eventsService    = mock<EventsService>();
    raffleAutoTicket = mock<RaffleAutoTicketService>();
    useCase          = new UpdateOrderStatusUseCase(orderRepo, eventsService, raffleAutoTicket);
    // La entidad ya cambió de estado en memoria: se devuelve la misma.
    orderRepo.updateStatus.mockImplementation(async (id, tenantId) => orderRepo.findById(id, tenantId));
    raffleAutoTicket.syncOrder.mockResolvedValue();
  });

  it('actualiza a PREPARING y emite evento order.updated', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    const result = await useCase.execute(order.id, 'tenant-1', OrderStatus.PREPARING);

    expect(result.status).toBe(OrderStatus.PREPARING);
    expect(eventsService.emitToBranch).toHaveBeenCalledWith('tenant-1', result.branchId, 'order.updated', result);
  });

  it('actualiza a DELIVERED y emite evento', async () => {
    const order = makeOrder(OrderStatus.PREPARING);
    orderRepo.findById.mockResolvedValue(order);

    const result = await useCase.execute(order.id, 'tenant-1', OrderStatus.DELIVERED);
    expect(result.status).toBe(OrderStatus.DELIVERED);
    expect(eventsService.emitToBranch).toHaveBeenCalledTimes(1);
  });

  it('actualiza a CANCELLED y emite evento', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    const result = await useCase.execute(order.id, 'tenant-1', OrderStatus.CANCELLED);
    expect(result.status).toBe(OrderStatus.CANCELLED);
  });

  it('lanza NotFoundException si el pedido no existe', async () => {
    orderRepo.findById.mockResolvedValue(null);
    await expect(useCase.execute('unknown-id', 'tenant-1', OrderStatus.PREPARING))
      .rejects.toThrow(NotFoundException);
  });

  it('lanza BadRequestException en transición inválida (DELIVERED → PREPARING)', async () => {
    const order = makeOrder(OrderStatus.DELIVERED);
    orderRepo.findById.mockResolvedValue(order);
    await expect(useCase.execute(order.id, 'tenant-1', OrderStatus.PREPARING))
      .rejects.toThrow(BadRequestException);
  });

  it('al cancelar concilia los tickets: el pedido ya no otorga ninguno', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    await useCase.execute(order.id, 'tenant-1', OrderStatus.CANCELLED);

    expect(raffleAutoTicket.syncOrder).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ orderId: order.id, awardsTickets: false }));
  });

  it('al anular guarda quién fue y el motivo sin espacios de más', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    await useCase.execute(order.id, 'tenant-1', OrderStatus.CANCELLED, { by: 'user-9', reason: '  Se fue el cliente ' });

    expect(orderRepo.updateStatus).toHaveBeenCalledWith(
      order.id, 'tenant-1', OrderStatus.PENDING, OrderStatus.CANCELLED, { by: 'user-9', reason: 'Se fue el cliente' },
    );
  });

  it('otro cambio de estado no guarda datos de anulación', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    await useCase.execute(order.id, 'tenant-1', OrderStatus.PREPARING, { by: 'user-9' });

    expect(orderRepo.updateStatus).toHaveBeenCalledWith(order.id, 'tenant-1', OrderStatus.PENDING, OrderStatus.PREPARING, undefined);
  });

  it('si otro equipo cambió el estado antes, avisa y no emite nada', async () => {
    orderRepo.findById.mockResolvedValue(makeOrder(OrderStatus.PENDING));
    orderRepo.updateStatus.mockResolvedValue(null);

    await expect(useCase.execute('o1', 'tenant-1', OrderStatus.CANCELLED)).rejects.toThrow(ConflictException);
    expect(eventsService.emitToBranch).not.toHaveBeenCalled();
  });

  it('no concilia tickets si el nuevo estado no es CANCELLED', async () => {
    const order = makeOrder(OrderStatus.PENDING);
    orderRepo.findById.mockResolvedValue(order);

    await useCase.execute(order.id, 'tenant-1', OrderStatus.PREPARING);

    expect(raffleAutoTicket.syncOrder).not.toHaveBeenCalled();
  });
});

import { BadRequestException, ForbiddenException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { MetricsService } from '../../../../common/metrics/metrics.service';
import { v4 as uuidv4 } from 'uuid';
import { toBoliviaDateString } from '../../../../common/utils/timezone.util';
import { Order } from '../../domain/entities/order.entity';
import { OrderItem } from '../../domain/entities/order-item.entity';
import { OrderPayment } from '../../domain/entities/order-payment.entity';
import { OrderRepositoryPort } from '../../domain/ports/order-repository.port';
import { BranchAccessService } from '../../../branch/application/services/branch-access.service';
import { ProductRepositoryPort } from '../../../catalog/domain/ports/product-repository.port';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../../catalog/domain/ports/option-group-repository.port';
import { optionResolver } from '../item-options';
import { CashSessionRepositoryPort } from '../../../cash-session/domain/ports/cash-session-repository.port';
import { TenantRepositoryPort } from '../../../tenant/domain/ports/tenant-repository.port';
import { EventsService } from '../../../events/events.service';
import { CreateOrderDto } from '../dto/create-order.dto';
import { Customer } from '../../../customers/domain/entities/customer.entity';
import { CustomerRepositoryPort, CUSTOMER_REPOSITORY_PORT } from '../../../customers/domain/ports/customer-repository.port';
import { toRaffleTicketSnapshot } from '../raffle-ticket-snapshot';
import { RaffleAutoTicketService } from '../../../raffles/application/services/raffle-auto-ticket.service';
import { OrderFlow, OrderStatus, PaymentMethod, UserRole, SOCKET_EVENTS } from '@pos/shared';

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject('OrderRepositoryPort')
    private readonly orderRepository: OrderRepositoryPort,

    private readonly branchAccess: BranchAccessService,

    @Inject('ProductRepositoryPort')
    private readonly productRepository: ProductRepositoryPort,

    @Inject('CashSessionRepositoryPort')
    private readonly cashSessionRepository: CashSessionRepositoryPort,

    @Inject('TenantRepositoryPort')
    private readonly tenantRepository: TenantRepositoryPort,

    @Optional() @Inject(CUSTOMER_REPOSITORY_PORT)
    private readonly customerRepository?: CustomerRepositoryPort,

    @Optional() private readonly eventsService?: EventsService,

    @Optional() private readonly raffleAutoTicket?: RaffleAutoTicketService,

    @Optional() private readonly metricsService?: MetricsService,

    @Optional() @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly optionGroups?: OptionGroupRepositoryPort,
  ) {}

  private readonly logger = new Logger(CreateOrderUseCase.name);

  /** `requestKey`: identifica el intento de venta. Reenviarlo devuelve el pedido ya creado. */
  async execute(
    tenantId: string,
    branchId: string,
    userId: string,
    role: UserRole,
    dto: CreateOrderDto,
    requestKey?: string,
  ): Promise<Order> {
    const previous = requestKey ? await this.orderRepository.findByRequestKey(tenantId, requestKey) : null;
    if (previous) return previous;

    // 1. La sucursal existe, es del tenant y está activa.
    await this.branchAccess.assertUsable(branchId, tenantId);

    // 2. Collect requested product ids (deduplicated for the lookup)
    const productIds = [...new Set(dto.items.map((item) => item.productId))];

    // 3. Fetch and validate all products belong to the tenant
    const products = await this.productRepository.findByIds(productIds, tenantId);

    if (products.length !== productIds.length) {
      const foundIds = new Set(products.map((p) => p.id));
      const missingIds = productIds.filter((id) => !foundIds.has(id));
      throw new BadRequestException(
        missingIds.length === 1
          ? 'Un producto del pedido ya no existe. Quítalo y vuelve a agregarlo.'
          : `${missingIds.length} productos del pedido ya no existen. Quítalos y vuelve a agregarlos.`,
      );
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    // Antes de crear el cliente o tomar número: un pedido rechazado no deja rastro.
    const optionsOf = await optionResolver(dto.items, tenantId, this.optionGroups);
    const itemOptions = dto.items.map((i) => optionsOf(productMap.get(i.productId)!, i.optionIds));

    // 3. Resolve optional customer
    let resolvedCustomerId: string | null = null;

    if (this.customerRepository) {
      if (dto.customerId) {
        const customer = await this.customerRepository.findById(dto.customerId, tenantId);
        if (!customer) {
          throw new BadRequestException(`Cliente ${dto.customerId} no encontrado`);
        }
        resolvedCustomerId = customer.id;
      } else if (dto.createCustomer) {
        const phone = dto.createCustomer.phone?.trim() || null;
        let customer: Customer | null = null;

        if (phone) {
          customer = await this.customerRepository.findByPhone(phone, tenantId);
        }

        if (!customer) {
          const newCustomer = Customer.create({
            tenantId,
            name: dto.createCustomer.name,
            phone: phone ?? undefined,
            email: dto.createCustomer.email,
          });
          customer = await this.customerRepository.save(newCustomer);
        }

        resolvedCustomerId = customer.id;
      }
    }

    // 4. Require an open cash session if any payment uses CASH — only when the branch
    //    has previously used cash management (at least one session exists).
    const hasCashPayment = (dto.payments ?? []).some((p) => p.method === PaymentMethod.CASH);
    if (hasCashPayment) {
      const anySessions = await this.cashSessionRepository.findByBranch(tenantId, branchId, 1);
      if (anySessions.length > 0) {
        const openSession = await this.cashSessionRepository.findOpenByBranch(tenantId, branchId);
        if (!openSession) {
          throw new BadRequestException('No hay una caja abierta. Abre la caja antes de registrar un pago en efectivo.');
        }
      }
    }

    // 5. Reserve the order number using the tenant's configured reset period
    const tenant = await this.tenantRepository.findById(tenantId);
    const resetPeriod = tenant?.orderNumberResetPeriod ?? 'DAILY';
    const orderNumber = await this.orderRepository.getNextOrderNumber(tenantId, branchId, toBoliviaDateString(new Date()), resetPeriod);

    // 6. Pre-generate the order id so items and payments can reference it
    const orderId = uuidv4();

    // 7. Build order items with product snapshot (name + price at time of order)
    const items: OrderItem[] = dto.items.map((itemDto, index) => {
      const product = productMap.get(itemDto.productId)!;

      return OrderItem.create({
        orderId,
        productId: product.id,
        productName: product.name,
        quantity: itemDto.quantity,
        ...itemOptions[index],
      });
    });

    // 8. Validate that payments sum matches the order total (tolerance ±0.01 for rounding)
    //    Skip validation when no payments provided (deferred payment flow)
    const subtotal = Math.round(items.reduce((sum, i) => sum + i.subtotal, 0) * 100) / 100;
    const hasCortesia = (dto.payments ?? []).some((p) => p.method === PaymentMethod.CORTESIA);
    if (dto.payments && dto.payments.length > 0) {
      const paymentsSum = Math.round(dto.payments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
      if (Math.abs(paymentsSum - subtotal) > 0.01) {
        throw new BadRequestException(
          `La suma de pagos (${paymentsSum}) no coincide con el total del pedido (${subtotal})`,
        );
      }

      if (hasCortesia && role !== UserRole.OWNER) {
        throw new ForbiddenException('Solo el propietario puede registrar pedidos de cortesía');
      }
      if (hasCortesia && dto.payments.length > 1) {
        throw new BadRequestException('Cortesía no puede combinarse con otros métodos de pago');
      }
    }

    // 9. Determine dominant payment method (null when no payments — deferred)
    const dominant = dto.payments?.length
      ? dto.payments.reduce((a, b) => (b.amount > a.amount ? b : a))
      : null;

    // 10. Build OrderPayment entities (empty array when deferred)
    const payments: OrderPayment[] = (dto.payments ?? []).map(
      (p) =>
        new OrderPayment({
          id:       uuidv4(),
          orderId,
          tenantId,
          method:   p.method as PaymentMethod,
          amount:   p.amount,
        }),
    );

    // 11. Create the aggregate root (subtotal + total computed inside)
    const order = Order.create({
      id: orderId,
      tenantId,
      branchId,
      orderNumber,
      type:          dto.type,
      paymentMethod: dominant?.method ?? null,
      payments,
      items,
      notes:      dto.notes ?? null,
      createdBy:  userId,
      customerId: resolvedCustomerId,
      // Al momento: se entrega al cobrar, no pasa por preparación.
      status: tenant?.orderFlow === OrderFlow.COUNTER ? OrderStatus.DELIVERED : OrderStatus.PENDING,
    });

    // 12. Persist and return
    const { order: saved, created } = await this.orderRepository.create(order, requestKey);
    if (!created) return saved;
    this.eventsService?.emitToBranch(tenantId, saved.branchId, SOCKET_EVENTS.ORDER_CREATED, saved);
    this.metricsService?.recordOrderCreated(dominant?.method ?? null, order.total);

    // 13. Raffle tickets: not awaited so they never delay the sale (the service logs its own failures)
    if (resolvedCustomerId && this.raffleAutoTicket) {
      void this.raffleAutoTicket.syncOrder(tenantId, toRaffleTicketSnapshot(saved));
    }

    return saved;
  }
}

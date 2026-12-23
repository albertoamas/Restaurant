import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '@pos/shared';
import { Order } from '../../domain/entities/order.entity';
import { OrderRepositoryPort, OrderState } from '../../domain/ports/order-repository.port';

export interface ListOrdersFilters {
  date?: string;
  from?: string;
  to?: string;
  status?: OrderStatus;
  state?: OrderState;
  branchId?: string;
  customerId?: string;
  q?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ListOrdersUseCase {
  constructor(
    @Inject('OrderRepositoryPort')
    private readonly orderRepository: OrderRepositoryPort,
  ) {}

  async execute(tenantId: string, filters: ListOrdersFilters = {}): Promise<{ data: Order[]; total: number }> {
    return this.orderRepository.findAll(tenantId, filters);
  }
}

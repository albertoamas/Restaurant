import { Inject, Injectable } from '@nestjs/common';
import { OrderRepositoryPort } from '../../domain/ports/order-repository.port';
import { currentSequencePeriods } from '../../domain/order-sequence-period';
import { toBoliviaDateString } from '../../../../common/utils/timezone.util';

@Injectable()
export class ResetOrderSequenceUseCase {
  constructor(
    @Inject('OrderRepositoryPort')
    private readonly orderRepository: OrderRepositoryPort,
  ) {}

  async execute(tenantId: string): Promise<{ reset: boolean }> {
    const periods = currentSequencePeriods(toBoliviaDateString(new Date()));
    await this.orderRepository.resetOrderSequences(tenantId, periods);
    return { reset: true };
  }
}

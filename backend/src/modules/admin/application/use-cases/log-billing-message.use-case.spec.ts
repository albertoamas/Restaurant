import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { SaasPlan } from '@pos/shared';
import { BillingRepositoryPort, BillingSnapshot } from '../../domain/ports/billing-repository.port';
import { LogBillingMessageUseCase } from './log-billing-message.use-case';

const snapshot: BillingSnapshot = {
  tenantId: 't1', tenantName: 'Pollos Doña Ana', isActive: true, plan: SaasPlan.PRO, planPriceBs: 150,
  config: null, paidPeriods: [], lastPayment: null, lastMessage: null,
};

describe('LogBillingMessageUseCase', () => {
  let repo: MockProxy<BillingRepositoryPort>;
  let useCase: LogBillingMessageUseCase;

  beforeEach(() => {
    repo = mock<BillingRepositoryPort>();
    useCase = new LogBillingMessageUseCase(repo);
    repo.findOne.mockResolvedValue(snapshot);
  });

  it('anota el mensaje con su mes', async () => {
    await useCase.execute('t1', { type: 'RECORDATORIO', periodYear: 2026, periodMonth: 11 });

    expect(repo.createMessage).toHaveBeenCalledWith({
      tenantId: 't1', type: 'RECORDATORIO', periodYear: 2026, periodMonth: 11,
    });
  });

  it('anota un mensaje sin mes', async () => {
    await useCase.execute('t1', { type: 'SUSPENDIDO' });

    expect(repo.createMessage).toHaveBeenCalledWith({
      tenantId: 't1', type: 'SUSPENDIDO', periodYear: null, periodMonth: null,
    });
  });

  it('rechaza un mes a medias', async () => {
    await expect(useCase.execute('t1', { type: 'RECORDATORIO', periodYear: 2026 })).rejects.toThrow(BadRequestException);
    expect(repo.createMessage).not.toHaveBeenCalled();
  });

  it('lanza NotFoundException si el negocio no existe', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(useCase.execute('t1', { type: 'RECORDATORIO' })).rejects.toThrow(NotFoundException);
  });
});

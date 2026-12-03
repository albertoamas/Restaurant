import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { SaasPlan } from '@pos/shared';
import { BillingRepositoryPort, BillingSnapshot } from '../../domain/ports/billing-repository.port';
import { UpdateTenantBillingUseCase } from './update-tenant-billing.use-case';

const snapshot: BillingSnapshot = {
  tenantId: 't1', tenantName: 'Pollos Doña Ana', isActive: true, plan: SaasPlan.PRO, planPriceBs: 150,
  config: null, paidPeriods: [], lastPayment: null, lastMessage: null,
};

const input = {
  contactName: '  Ana Pérez ', whatsapp: '7123 4567', customAmountBs: null, dueDay: 29, startYear: 2026, startMonth: 12,
};

describe('UpdateTenantBillingUseCase', () => {
  let repo: MockProxy<BillingRepositoryPort>;
  let useCase: UpdateTenantBillingUseCase;

  beforeEach(() => {
    repo = mock<BillingRepositoryPort>();
    useCase = new UpdateTenantBillingUseCase(repo);
    repo.findOne.mockResolvedValue(snapshot);
  });

  it('guarda el WhatsApp boliviano con 591 y el nombre sin espacios sobrantes', async () => {
    await useCase.execute('t1', input);

    expect(repo.saveConfig).toHaveBeenCalledWith('t1', expect.objectContaining({
      contactName: 'Ana Pérez', whatsapp: '59171234567', monthlyAmountBs: null,
    }));
  });

  it('respeta un número que ya trae código de país', async () => {
    await useCase.execute('t1', { ...input, whatsapp: '+54 9 11 2345 6789' });

    expect(repo.saveConfig).toHaveBeenCalledWith('t1', expect.objectContaining({ whatsapp: '5491123456789' }));
  });

  it('un WhatsApp vacío queda sin número', async () => {
    await useCase.execute('t1', { ...input, whatsapp: '  ' });

    expect(repo.saveConfig).toHaveBeenCalledWith('t1', expect.objectContaining({ whatsapp: null }));
  });

  it('rechaza un WhatsApp con un largo imposible', async () => {
    await expect(useCase.execute('t1', { ...input, whatsapp: '12345' })).rejects.toThrow(BadRequestException);
    expect(repo.saveConfig).not.toHaveBeenCalled();
  });

  it('lanza NotFoundException si el negocio no existe', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(useCase.execute('t1', input)).rejects.toThrow(NotFoundException);
    expect(repo.saveConfig).not.toHaveBeenCalled();
  });
});

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { SaasPlan, TenantPaymentDto } from '@pos/shared';
import { BillingRepositoryPort, BillingSnapshot } from '../../domain/ports/billing-repository.port';
import { RegisterTenantPaymentUseCase } from './register-tenant-payment.use-case';
import { ToggleTenantActiveUseCase } from './toggle-tenant-active.use-case';

const snapshot = (over: Partial<BillingSnapshot> = {}): BillingSnapshot => ({
  tenantId: 't1',
  tenantName: 'Pollos Doña Ana',
  isActive: true,
  plan: SaasPlan.PRO,
  planPriceBs: 150,
  config: { contactName: 'Ana', whatsapp: '59171234567', monthlyAmountBs: null, dueDay: 29, startYear: 2026, startMonth: 12 },
  paidPeriods: [],
  lastPayment: null,
  lastMessage: null,
  ...over,
});

const payment: TenantPaymentDto = {
  id: 'p1', periodYear: 2026, periodMonth: 12, amountBs: 150, note: null, paidAt: '2026-12-03T15:00:00.000Z',
};

const input = { periodYear: 2026, periodMonth: 12, amountBs: 150 };

describe('RegisterTenantPaymentUseCase', () => {
  let repo: MockProxy<BillingRepositoryPort>;
  let toggle: MockProxy<ToggleTenantActiveUseCase>;
  let useCase: RegisterTenantPaymentUseCase;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-03T15:00:00.000Z'));
    repo = mock<BillingRepositoryPort>();
    toggle = mock<ToggleTenantActiveUseCase>();
    useCase = new RegisterTenantPaymentUseCase(repo, toggle);
  });

  afterEach(() => jest.useRealTimers());

  it('registra el pago y devuelve el negocio al día', async () => {
    repo.findOne
      .mockResolvedValueOnce(snapshot())
      .mockResolvedValueOnce(snapshot({ paidPeriods: [{ year: 2026, month: 12 }], lastPayment: payment }));
    repo.createPayment.mockResolvedValue(payment);

    const result = await useCase.execute('t1', { ...input, note: '  transferencia  ' });

    expect(repo.createPayment).toHaveBeenCalledWith({
      tenantId: 't1', periodYear: 2026, periodMonth: 12, amountBs: 150, note: 'transferencia',
    });
    expect(result.billing.status).toBe('AL_DIA');
    expect(result.reactivated).toBe(false);
    expect(toggle.execute).not.toHaveBeenCalled();
  });

  it('reactiva un negocio suspendido si se pide', async () => {
    repo.findOne.mockResolvedValue(snapshot({ isActive: false }));
    repo.createPayment.mockResolvedValue(payment);

    const result = await useCase.execute('t1', { ...input, reactivate: true });

    expect(toggle.execute).toHaveBeenCalledWith('t1');
    expect(result.reactivated).toBe(true);
  });

  it('no toca un negocio activo aunque se pida reactivar', async () => {
    repo.findOne.mockResolvedValue(snapshot());
    repo.createPayment.mockResolvedValue(payment);

    await useCase.execute('t1', { ...input, reactivate: true });

    expect(toggle.execute).not.toHaveBeenCalled();
  });

  it('no reactiva si el mes ya tenía pago', async () => {
    repo.findOne.mockResolvedValue(snapshot({ isActive: false }));
    repo.createPayment.mockResolvedValue(null);

    await expect(useCase.execute('t1', { ...input, reactivate: true })).rejects.toThrow(ConflictException);
    expect(toggle.execute).not.toHaveBeenCalled();
  });

  it('exige los datos de cobro configurados', async () => {
    repo.findOne.mockResolvedValue(snapshot({ config: null }));

    await expect(useCase.execute('t1', input)).rejects.toThrow(BadRequestException);
    expect(repo.createPayment).not.toHaveBeenCalled();
  });

  it('lanza NotFoundException si el negocio no existe', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(useCase.execute('t1', input)).rejects.toThrow(NotFoundException);
  });
});

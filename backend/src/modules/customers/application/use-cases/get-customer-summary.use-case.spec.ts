import { NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { CustomerHistoryFigures, CustomerRepositoryPort } from '../../domain/ports/customer-repository.port';
import { GetCustomerSummaryUseCase } from './get-customer-summary.use-case';

const figures = (over: Partial<CustomerHistoryFigures> = {}): CustomerHistoryFigures => ({
  createdAt: new Date('2026-10-01T15:00:00Z'),
  purchaseCount: 24, totalSpent: 3601, firstOrderAt: new Date('2026-10-07T19:42:00Z'),
  favoriteProduct: 'Silpancho',
  ...over,
});

describe('GetCustomerSummaryUseCase', () => {
  let repo: MockProxy<CustomerRepositoryPort>;
  let useCase: GetCustomerSummaryUseCase;

  beforeEach(() => {
    repo = mock<CustomerRepositoryPort>();
    useCase = new GetCustomerSummaryUseCase(repo);
  });

  it('arma los datos de la ficha', async () => {
    repo.historyFigures.mockResolvedValue(figures());
    expect(await useCase.execute('c1', 't1')).toEqual({
      customerId: 'c1', customerSince: '2026-10-01T15:00:00.000Z', averageTicket: 150.04, favoriteProduct: 'Silpancho',
    });
    expect(repo.historyFigures).toHaveBeenCalledWith('c1', 't1');
  });

  it('es cliente desde su primera compra si es anterior a su alta', async () => {
    repo.historyFigures.mockResolvedValue(figures({ createdAt: new Date('2026-11-01T12:00:00Z') }));
    expect((await useCase.execute('c1', 't1')).customerSince).toBe('2026-10-07T19:42:00.000Z');
  });

  it('sin compras no inventa promedio ni producto', async () => {
    repo.historyFigures.mockResolvedValue(figures({ purchaseCount: 0, totalSpent: 0, firstOrderAt: null, favoriteProduct: null }));
    const s = await useCase.execute('c1', 't1');
    expect(s).toMatchObject({ averageTicket: null, favoriteProduct: null, customerSince: '2026-10-01T15:00:00.000Z' });
  });

  it('cliente de otro negocio o inexistente: 404', async () => {
    repo.historyFigures.mockResolvedValue(null);
    await expect(useCase.execute('c1', 't1')).rejects.toThrow(NotFoundException);
  });
});

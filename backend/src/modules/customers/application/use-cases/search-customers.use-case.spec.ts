import { SearchCustomersUseCase, RECENT_LIMIT } from './search-customers.use-case';
import type { CustomerRepositoryPort } from '../../domain/ports/customer-repository.port';

describe('SearchCustomersUseCase', () => {
  const found = [{ id: 'c1', name: 'Ana', phone: null, purchaseCount: 3 }];
  let repo: { search: jest.Mock; recent: jest.Mock };
  let useCase: SearchCustomersUseCase;

  beforeEach(() => {
    repo = { search: jest.fn().mockResolvedValue(found), recent: jest.fn().mockResolvedValue(found) };
    useCase = new SearchCustomersUseCase(repo as unknown as CustomerRepositoryPort);
  });

  it('sin texto devuelve los clientes recientes del tenant', async () => {
    await expect(useCase.execute('  ', 't1')).resolves.toEqual(found);
    expect(repo.recent).toHaveBeenCalledWith('t1', RECENT_LIMIT);
    expect(repo.search).not.toHaveBeenCalled();
  });

  it('con una sola letra no busca ni devuelve recientes', async () => {
    await expect(useCase.execute('a', 't1')).resolves.toEqual([]);
    expect(repo.search).not.toHaveBeenCalled();
    expect(repo.recent).not.toHaveBeenCalled();
  });

  it('con dos letras o más busca por el texto sin espacios de más', async () => {
    await useCase.execute(' an ', 't1');
    expect(repo.search).toHaveBeenCalledWith('an', 't1');
  });
});

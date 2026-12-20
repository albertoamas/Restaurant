import { mock, MockProxy } from 'jest-mock-extended';
import { CashSessionStatus } from '@pos/shared';
import { GetSessionHistoryUseCase } from './get-session-history.use-case';
import { CashSessionRepositoryPort } from '../../domain/ports/cash-session-repository.port';
import { CashSession } from '../../domain/entities/cash-session.entity';

function closed(id: string, openedBy: string, closedBy: string | null): CashSession {
  return CashSession.reconstitute({
    id, tenantId: 't1', branchId: 'b1', openedBy, closedBy,
    openingAmount: 200, closingAmount: 250, expectedAmount: 250, difference: 0,
    status: CashSessionStatus.CLOSED, openedAt: new Date(), closedAt: new Date(), notes: null,
  });
}

describe('GetSessionHistoryUseCase', () => {
  let repo: MockProxy<CashSessionRepositoryPort>;
  let useCase: GetSessionHistoryUseCase;

  beforeEach(() => {
    repo = mock<CashSessionRepositoryPort>();
    useCase = new GetSessionHistoryUseCase(repo);
  });

  it('pide la página indicada y devuelve el total', async () => {
    repo.findClosedPage.mockResolvedValue({ items: [], total: 57 });
    repo.userNames.mockResolvedValue(new Map());

    const result = await useCase.execute('t1', 'b1', 20, 40);

    expect(repo.findClosedPage).toHaveBeenCalledWith('t1', 'b1', 20, 40);
    expect(result).toEqual({ items: [], total: 57 });
  });

  it('agrega el nombre de quién abrió y quién cerró', async () => {
    repo.findClosedPage.mockResolvedValue({ items: [closed('s1', 'u1', 'u2')], total: 1 });
    repo.userNames.mockResolvedValue(new Map([['u1', 'Ana'], ['u2', 'Marcela']]));

    const { items } = await useCase.execute('t1', 'b1');

    expect(repo.userNames).toHaveBeenCalledWith('t1', ['u1', 'u2']);
    expect(items[0]).toMatchObject({ id: 's1', openedByName: 'Ana', closedByName: 'Marcela' });
  });

  it('un usuario borrado se muestra como "-"; sin cierre registrado, null', async () => {
    repo.findClosedPage.mockResolvedValue({ items: [closed('s1', 'u9', null)], total: 1 });
    repo.userNames.mockResolvedValue(new Map());

    const { items } = await useCase.execute('t1', 'b1');

    expect(items[0]).toMatchObject({ openedByName: '-', closedByName: null });
  });
});

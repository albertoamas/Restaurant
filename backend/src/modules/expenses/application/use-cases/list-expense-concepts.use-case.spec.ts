import { mock, MockProxy } from 'jest-mock-extended';
import { EXPENSE_USAGE_DAYS } from '@pos/shared';
import { ListExpenseConceptsUseCase } from './list-expense-concepts.use-case';
import { ExpenseConceptRepositoryPort } from '../../domain/ports/expense-concept-repository.port';
import { ExpenseCategoryRepositoryPort } from '../../domain/ports/expense-category-repository.port';
import { ExpenseConceptEntity } from '../../domain/entities/expense-concept.entity';
import { ExpenseCategoryEntity } from '../../domain/entities/expense-category.entity';

const TENANT = 'tenant-1';

describe('ListExpenseConceptsUseCase', () => {
  let useCase: ListExpenseConceptsUseCase;
  let repo: MockProxy<ExpenseConceptRepositoryPort>;
  let categoryRepo: MockProxy<ExpenseCategoryRepositoryPort>;
  let carne: ExpenseConceptEntity;
  let luz: ExpenseConceptEntity;

  beforeEach(() => {
    repo         = mock<ExpenseConceptRepositoryPort>();
    categoryRepo = mock<ExpenseCategoryRepositoryPort>();
    useCase      = new ListExpenseConceptsUseCase(repo, categoryRepo);

    const insumos = ExpenseCategoryEntity.create({ tenantId: TENANT, name: 'Insumos', icon: null, trackQuantity: true, sortOrder: 0 });
    carne = ExpenseConceptEntity.create({ tenantId: TENANT, categoryId: insumos.id, name: 'Carne', unit: 'kg', defaultUnitPrice: 35, sortOrder: 0 });
    luz   = ExpenseConceptEntity.create({ tenantId: TENANT, categoryId: insumos.id, name: 'Luz', unit: null, defaultUnitPrice: null, sortOrder: 1 });
    repo.findAll.mockResolvedValue([carne, luz]);
    categoryRepo.findAll.mockResolvedValue([insumos]);
    repo.usageSince.mockResolvedValue(new Map([[carne.id, { count: 4, lastQuantity: 5, lastUnitPrice: 38 }]]));
  });

  it('suma el uso reciente y lo de la última vez a cada concepto', async () => {
    const [c, l] = await useCase.execute(TENANT);

    expect(c).toMatchObject({ name: 'Carne', categoryName: 'Insumos', usageCount: 4, lastQuantity: 5, lastUnitPrice: 38 });
    expect(l).toMatchObject({ name: 'Luz', usageCount: 0, lastQuantity: null, lastUnitPrice: null });
  });

  it(`cuenta el uso de los últimos ${EXPENSE_USAGE_DAYS} días`, async () => {
    const before = Date.now();
    await useCase.execute(TENANT);

    const since = repo.usageSince.mock.calls[0][1].getTime();
    const days = (before - since) / (24 * 60 * 60 * 1000);
    expect(Math.round(days)).toBe(EXPENSE_USAGE_DAYS);
  });
});

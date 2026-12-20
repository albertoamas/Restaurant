import { Inject, Injectable } from '@nestjs/common';
import { EXPENSE_USAGE_DAYS, ExpenseConceptDto } from '@pos/shared';
import {
  EXPENSE_CATEGORY_REPOSITORY_PORT,
  ExpenseCategoryRepositoryPort,
} from '../../domain/ports/expense-category-repository.port';
import {
  EXPENSE_CONCEPT_REPOSITORY_PORT,
  ExpenseConceptRepositoryPort,
} from '../../domain/ports/expense-concept-repository.port';
import { toExpenseConceptDto } from './expense-concept.mapper';

@Injectable()
export class ListExpenseConceptsUseCase {
  constructor(
    @Inject(EXPENSE_CONCEPT_REPOSITORY_PORT)
    private readonly repo: ExpenseConceptRepositoryPort,
    @Inject(EXPENSE_CATEGORY_REPOSITORY_PORT)
    private readonly categoryRepo: ExpenseCategoryRepositoryPort,
  ) {}

  async execute(tenantId: string): Promise<ExpenseConceptDto[]> {
    const since = new Date(Date.now() - EXPENSE_USAGE_DAYS * 24 * 60 * 60 * 1000);
    const [concepts, categories, usage] = await Promise.all([
      this.repo.findAll(tenantId),
      this.categoryRepo.findAll(tenantId),
      this.repo.usageSince(tenantId, since),
    ]);
    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

    return concepts.map((concept) =>
      toExpenseConceptDto(concept, categoryNames.get(concept.categoryId) ?? '', usage.get(concept.id)),
    );
  }
}

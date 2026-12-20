import { ExpenseConceptDto } from '@pos/shared';
import { ExpenseConceptEntity } from '../../domain/entities/expense-concept.entity';
import { ExpenseConceptUsage } from '../../domain/ports/expense-concept-repository.port';

/** Sin `usage` (recién creado o editado) cuenta como nunca usado. */
export function toExpenseConceptDto(
  concept: ExpenseConceptEntity,
  categoryName: string,
  usage?: ExpenseConceptUsage,
): ExpenseConceptDto {
  return {
    id:               concept.id,
    categoryId:       concept.categoryId,
    categoryName,
    name:             concept.name,
    unit:             concept.unit,
    defaultUnitPrice: concept.defaultUnitPrice,
    isActive:         concept.isActive,
    usageCount:       usage?.count ?? 0,
    lastQuantity:     usage?.lastQuantity ?? null,
    lastUnitPrice:    usage?.lastUnitPrice ?? null,
  };
}

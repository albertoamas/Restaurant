import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ExpenseConcept as PrismaExpenseConcept } from '@prisma/client';
import { ExpenseConceptEntity } from '../../domain/entities/expense-concept.entity';
import { ExpenseConceptRepositoryPort, ExpenseConceptUsage } from '../../domain/ports/expense-concept-repository.port';
import { PrismaService } from '../../../prisma/prisma.service';

function toDomain(row: PrismaExpenseConcept): ExpenseConceptEntity {
  return ExpenseConceptEntity.reconstitute({
    id:               row.id,
    tenantId:         row.tenantId,
    categoryId:       row.categoryId,
    name:             row.name,
    unit:             row.unit ?? null,
    defaultUnitPrice: row.defaultUnitPrice === null ? null : Number(row.defaultUnitPrice),
    isActive:         row.isActive,
    sortOrder:        row.sortOrder,
    createdAt:        row.createdAt,
  });
}

@Injectable()
export class ExpenseConceptRepository implements ExpenseConceptRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string): Promise<ExpenseConceptEntity[]> {
    const rows = await this.prisma.expenseConcept.findMany({
      where:   { tenantId, isActive: true, category: { isActive: true } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toDomain);
  }

  async usageSince(tenantId: string, since: Date): Promise<Map<string, ExpenseConceptUsage>> {
    // Por concepto: cuántos ítems vigentes desde `since` y la fila del más reciente.
    const rows = await this.prisma.$queryRaw<{ concept_id: string; n: bigint; quantity: Prisma.Decimal; unit_price: Prisma.Decimal }[]>(Prisma.sql`
      SELECT concept_id, n, quantity, unit_price FROM (
        SELECT ei.concept_id, ei.quantity, ei.unit_price,
               COUNT(*) OVER (PARTITION BY ei.concept_id) AS n,
               ROW_NUMBER() OVER (PARTITION BY ei.concept_id ORDER BY e.expense_date DESC, e.created_at DESC) AS rn
        FROM expense_items ei
        JOIN expenses e ON e.id = ei.expense_id
        WHERE e.tenant_id = ${tenantId}
          AND e.status = 'ACTIVE'
          AND ei.concept_id IS NOT NULL
          AND e.expense_date >= ${since}
      ) u
      WHERE rn = 1
    `);
    return new Map(rows.map((r) => [r.concept_id, {
      count:         Number(r.n),
      lastQuantity:  Number(r.quantity),
      lastUnitPrice: Number(r.unit_price),
    }]));
  }

  async findById(id: string, tenantId: string): Promise<ExpenseConceptEntity | null> {
    const row = await this.prisma.expenseConcept.findFirst({ where: { id, tenantId } });
    return row ? toDomain(row) : null;
  }

  async findByName(tenantId: string, name: string): Promise<ExpenseConceptEntity | null> {
    const row = await this.prisma.expenseConcept.findFirst({
      where:   { tenantId, name: { equals: name, mode: 'insensitive' } },
      // El activo primero: el nombre es único solo entre activos, y los eliminados pueden repetirlo.
      orderBy: { isActive: 'desc' },
    });
    return row ? toDomain(row) : null;
  }


  async save(concept: ExpenseConceptEntity): Promise<ExpenseConceptEntity> {
    const row = await this.prisma.expenseConcept.create({
      data: {
        id:               concept.id,
        tenantId:         concept.tenantId,
        categoryId:       concept.categoryId,
        name:             concept.name,
        unit:             concept.unit,
        defaultUnitPrice: concept.defaultUnitPrice,
        isActive:         concept.isActive,
        sortOrder:        concept.sortOrder,
        createdAt:        concept.createdAt,
      },
    });
    return toDomain(row);
  }

  async update(concept: ExpenseConceptEntity): Promise<ExpenseConceptEntity> {
    // `updateMany` + relectura en vez de `update`: Prisma exige un `where` único
    // y `(id, tenantId)` no tiene índice compuesto, así que `update` obligaría a
    // filtrar solo por id y dejaría la fila de otro tenant al alcance.
    const { count } = await this.prisma.expenseConcept.updateMany({
      where: { id: concept.id, tenantId: concept.tenantId },
      data: {
        categoryId:       concept.categoryId,
        name:             concept.name,
        unit:             concept.unit,
        defaultUnitPrice: concept.defaultUnitPrice,
        isActive:         concept.isActive,
        sortOrder:        concept.sortOrder,
      },
    });
    if (count === 0) {
      throw new NotFoundException('Gasto predefinido no encontrado');
    }

    const row = await this.prisma.expenseConcept.findFirstOrThrow({
      where: { id: concept.id, tenantId: concept.tenantId },
    });
    return toDomain(row);
  }

  async deactivate(id: string, tenantId: string): Promise<void> {
    await this.prisma.expenseConcept.updateMany({
      where: { id, tenantId },
      data:  { isActive: false },
    });
  }

}

import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { OptionGroup } from '../../domain/entities/option-group.entity';
import { OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';

const INCLUDE = { options: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } } satisfies Prisma.OptionGroupInclude;
type Row = Prisma.OptionGroupGetPayload<{ include: typeof INCLUDE }>;

const toDomain = (row: Row) => OptionGroup.reconstitute({
  id: row.id,
  tenantId: row.tenantId,
  name: row.name,
  options: row.options.map(({ id, name, extraPrice, isActive }) => ({ id, name, extraPrice: Number(extraPrice), isActive })),
});

@Injectable()
export class OptionGroupRepository implements OptionGroupRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findAllByTenant(tenantId: string): Promise<OptionGroup[]> {
    const rows = await this.prisma.optionGroup.findMany({
      where: { tenantId }, include: INCLUDE, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toDomain);
  }

  async findById(id: string, tenantId: string): Promise<OptionGroup | null> {
    const row = await this.prisma.optionGroup.findFirst({ where: { id, tenantId }, include: INCLUDE });
    return row ? toDomain(row) : null;
  }

  async create(group: OptionGroup): Promise<OptionGroup> {
    const row = await this.prisma.optionGroup.create({
      data: {
        id: group.id, tenantId: group.tenantId, name: group.name,
        options: { create: group.options.map((o, sortOrder) => ({ ...o, tenantId: group.tenantId, sortOrder })) },
      },
      include: INCLUDE,
    });
    return toDomain(row);
  }

  async update(group: OptionGroup): Promise<OptionGroup | null> {
    const { id: groupId, tenantId } = group;
    return this.prisma.$transaction(async (tx) => {
      // Bloquea la lista: dos ediciones a la vez quedan una después de la otra, no mezcladas.
      const { count } = await tx.optionGroup.updateMany({ where: { id: groupId, tenantId }, data: { name: group.name } });
      if (count === 0) return null;
      const existing = new Set((await tx.optionItem.findMany({ where: { groupId, tenantId }, select: { id: true } })).map((o) => o.id));
      await tx.optionItem.deleteMany({ where: { groupId, tenantId, id: { notIn: group.options.map((o) => o.id) } } });
      for (const [sortOrder, { id, name, extraPrice, isActive }] of group.options.entries()) {
        if (existing.has(id)) await tx.optionItem.update({ where: { id }, data: { name, extraPrice, isActive, sortOrder } });
        else await tx.optionItem.create({ data: { id, tenantId, groupId, name, extraPrice, isActive, sortOrder } });
      }
      return toDomain(await tx.optionGroup.findUniqueOrThrow({ where: { id: groupId }, include: INCLUDE }));
    });
  }

  async delete(id: string, tenantId: string): Promise<boolean> {
    return (await this.prisma.optionGroup.deleteMany({ where: { id, tenantId } })).count > 0;
  }
}

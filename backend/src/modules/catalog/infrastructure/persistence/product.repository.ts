import { Injectable } from '@nestjs/common';
import { ProductPage, ProductRepositoryPort } from '../../domain/ports/product-repository.port';
import { Product } from '../../domain/entities/product.entity';
import { PrismaService } from '../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

const INCLUDE = { optionGroups: { select: { groupId: true, required: true, choose: true } } } satisfies Prisma.ProductInclude;
type PrismaProduct = Prisma.ProductGetPayload<{ include: typeof INCLUDE }>;

function toDomain(row: PrismaProduct): Product {
  return Product.reconstitute({
    id: row.id,
    tenantId: row.tenantId,
    categoryId: row.categoryId,
    name: row.name,
    price: Number(row.price),
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    createdAt: row.createdAt,
    optionGroups: row.optionGroups,
  });
}

@Injectable()
export class ProductRepository implements ProductRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findAllByTenant(tenantId: string, categoryId?: string, includeInactive = false, page = 1, limit = 100, q?: string): Promise<ProductPage> {
    const safeLimit = Math.min(limit, 200);
    const skip = (page - 1) * safeLimit;
    const where = {
      tenantId,
      ...(includeInactive ? {} : { isActive: true }),
      ...(categoryId ? { categoryId } : {}),
      ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: INCLUDE,
        // Orden total y estable: por categoría (su orden), luego por nombre y el id para desempatar.
        // Por createdAt no servía: los productos cargados juntos comparten la misma marca de
        // tiempo, y Postgres devolvía los empates en orden físico, que cambia al editar una fila.
        orderBy: [{ isActive: 'desc' }, { category: { sortOrder: 'asc' } }, { categoryId: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        skip,
        take: safeLimit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { data: rows.map(toDomain), total };
  }

  async findById(id: string, tenantId: string): Promise<Product | null> {
    const row = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: INCLUDE,
    });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: string[], tenantId: string): Promise<Product[]> {
    const rows = await this.prisma.product.findMany({
      where: { id: { in: ids }, tenantId, isActive: true },
      include: INCLUDE,
    });
    return rows.map(toDomain);
  }

  /** Solo productos activos: desactivar uno libera cupo del plan. */
  async countByTenant(tenantId: string): Promise<number> {
    return this.prisma.product.count({ where: { tenantId, isActive: true } });
  }

  async save(product: Product): Promise<Product> {
    const data = {
      id: product.id,
      tenantId: product.tenantId,
      categoryId: product.categoryId,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      isActive: product.isActive,
      createdAt: product.createdAt,
    };

    const links = product.optionGroups.map(({ groupId, required, choose }) => ({ groupId, required, choose, tenantId: product.tenantId }));

    const row = await this.prisma.product.upsert({
      where: { id: product.id },
      create: { ...data, optionGroups: { create: links } },
      update: { ...data, optionGroups: { deleteMany: {}, create: links } },
      include: INCLUDE,
    });
    return toDomain(row);
  }

  async isUsedByRaffle(id: string, tenantId: string): Promise<boolean> {
    return (await this.prisma.raffle.count({ where: { tenantId, productId: id } })) > 0;
  }

  async delete(id: string, tenantId: string): Promise<void> {
    await this.prisma.product.delete({ where: { id, tenantId } });
  }
}

import { BadRequestException } from '@nestjs/common';
import { OptionGroupRepositoryPort } from '../domain/ports/option-group-repository.port';

/** Las listas que pide un producto existen y son de este negocio. */
export async function assertOptionGroups(links: { groupId: string }[] | undefined, tenantId: string, repo?: OptionGroupRepositoryPort): Promise<void> {
  if (!links?.length) return;
  const own = new Set((await repo?.findAllByTenant(tenantId))?.map((g) => g.id));
  if (links.some((l) => !own.has(l.groupId))) {
    throw new BadRequestException('Una lista de opciones del producto ya no existe. Vuelve a abrir el producto.');
  }
}

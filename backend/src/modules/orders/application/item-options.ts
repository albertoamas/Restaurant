import { BadRequestException } from '@nestjs/common';
import { OptionGroup, OptionItem } from '../../catalog/domain/entities/option-group.entity';
import { Product, ProductOptionLink } from '../../catalog/domain/entities/product.entity';
import { OptionGroupRepositoryPort } from '../../catalog/domain/ports/option-group-repository.port';

function isAllowed(link: ProductOptionLink, group: OptionGroup, picked: OptionItem[]): boolean {
  if (link.required) {
    // Con todas las opciones apagadas no hay de dónde elegir.
    return picked.length === link.choose || (picked.length === 0 && !group.options.some((o) => o.isActive));
  }
  return new Set(picked).size === picked.length && (link.choose === null || picked.length <= link.choose);
}

/**
 * Lo elegido en un producto, en el orden de las listas: dos copas iguales quedan iguales aunque se
 * hayan tocado al revés. Una opción apagada se acepta: estaba disponible cuando se eligió.
 */
function pickedOptions(product: Product, optionIds: string[], groups: OptionGroup[]): OptionItem[] {
  const all: OptionItem[] = [];
  let allowed = true;
  for (const group of groups) {
    const link = product.optionGroups.find((l) => l.groupId === group.id);
    if (!link) continue;
    const picked = group.options.flatMap((o) => optionIds.filter((id) => id === o.id).map(() => o));
    if (!isAllowed(link, group, picked)) allowed = false;
    all.push(...picked);
  }
  if (!allowed || all.length !== optionIds.length) {
    throw new BadRequestException(`Las opciones de ${product.name} cambiaron. Quítalo del pedido y vuelve a agregarlo.`);
  }
  return all;
}

/**
 * Una función que da los nombres de lo elegido en cada ítem y su precio con los extras. Lee las listas
 * solo si algún ítem trae opciones. Sin `optionIds` no se exige nada: así vende una app instalada que
 * todavía no se actualizó.
 */
export async function optionResolver(items: { optionIds?: string[] }[], tenantId: string, repo?: OptionGroupRepositoryPort) {
  const groups = items.some((i) => i.optionIds) ? await repo?.findAllByTenant(tenantId) ?? [] : [];
  return (product: Product, optionIds?: string[]): { options: string[]; unitPrice: number } => {
    if (!optionIds) return { options: [], unitPrice: product.price };
    const picked = pickedOptions(product, optionIds, groups);
    return {
      options: picked.map((o) => o.name),
      unitPrice: Math.round(picked.reduce((sum, o) => sum + o.extraPrice, product.price) * 100) / 100,
    };
  };
}

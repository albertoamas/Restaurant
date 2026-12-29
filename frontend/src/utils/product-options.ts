import type { OptionGroupDto, OptionItemDto, ProductDto, ProductOptionGroupDto } from '@pos/shared';

/** Lo que se pregunta al vender un producto. Las reglas de `required` y `choose`: ver el DTO. */
export interface Choice {
  id: string;
  name: string;
  required: boolean;
  choose: number | null;
  options: OptionItemDto[];
}

/** Qué se elige al vender un producto, primero lo obligatorio. Una lista con todo apagado no se pregunta. */
export function choicesFor(product: Pick<ProductDto, 'optionGroups'>, groups: OptionGroupDto[]): Choice[] {
  return groups.flatMap((g) => {
    const link = product.optionGroups?.find((l) => l.groupId === g.id);
    const options = g.options.filter((o) => o.isActive);
    return link && options.length > 0 ? [{ id: g.id, name: g.name, required: link.required, choose: link.choose, options }] : [];
  }).sort((a, b) => Number(b.required) - Number(a.required));
}

/** Lo elegido en el orden de las listas: chocolate y frutilla es lo mismo que frutilla y chocolate. */
export function inListOrder(choices: Choice[], picked: Record<string, string[]>): OptionItemDto[] {
  return choices.flatMap((c) => c.options.flatMap((o) =>
    (picked[c.id] ?? []).filter((id) => id === o.id).map(() => o)));
}

/** "elige 2", "hasta 3" u "opcional". */
export function ruleText({ required, choose }: Pick<ProductOptionGroupDto, 'required' | 'choose'>): string {
  return required ? `elige ${choose}` : choose === null ? 'opcional' : `hasta ${choose}`;
}

/** " +5" o nada. */
export const extraText = (price: number) => (price > 0 ? ` +${Number.isInteger(price) ? price : price.toFixed(2)}` : '');

/** "Chocolate, Frutilla" */
export const optionsText = (options: string[] = []) => options.join(', ');

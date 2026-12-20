import type { CategoryDto } from '@pos/shared';

/**
 * Tono de una categoría para las tarjetas de producto sin foto (bloque con la inicial).
 *
 * El tono se asigna por la posición de la categoría en la lista completa ordenada
 * (sortOrder, luego nombre), no por la lista filtrada: así un producto conserva su color al
 * cambiar de categoría o buscar. Mismo criterio que los colores de sucursal en reportes.
 *
 * Los colores son tokens de la marca (`--color-cat-N` en styles/index.css): tinte translúcido y
 * texto con variante para el tema oscuro.
 */
export const CATEGORY_TONES = [
  'bg-cat-1 text-cat-1-text',
  'bg-cat-2 text-cat-2-text',
  'bg-cat-3 text-cat-3-text',
  'bg-cat-4 text-cat-4-text',
  'bg-cat-5 text-cat-5-text',
  'bg-cat-6 text-cat-6-text',
  'bg-cat-7 text-cat-7-text',
  'bg-cat-8 text-cat-8-text',
] as const;

/** Mapa categoryId → clases de tono, estable para toda la lista de categorías. */
export function buildCategoryTones(categories: CategoryDto[]): Map<string, string> {
  const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  return new Map(ordered.map((c, i) => [c.id, CATEGORY_TONES[i % CATEGORY_TONES.length]]));
}

/** Franja de color por categoría (tarjetas compactas): el mismo orden que los tonos. */
export const CATEGORY_BARS = [
  'bg-cat-1-text', 'bg-cat-2-text', 'bg-cat-3-text', 'bg-cat-4-text',
  'bg-cat-5-text', 'bg-cat-6-text', 'bg-cat-7-text', 'bg-cat-8-text',
] as const;

/** Mapa categoryId → clase de la franja, con la misma asignación que `buildCategoryTones`. */
export function buildCategoryBars(categories: CategoryDto[]): Map<string, string> {
  const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  return new Map(ordered.map((c, i) => [c.id, CATEGORY_BARS[i % CATEGORY_BARS.length]]));
}

/** Primera letra del nombre (ignora espacios y signos iniciales), en mayúscula. */
export function productInitial(name: string): string {
  const match = name.trim().match(/\p{L}|\p{N}/u);
  return match ? match[0].toLocaleUpperCase('es') : '?';
}

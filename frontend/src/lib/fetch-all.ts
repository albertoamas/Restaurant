/** Máximo de filas por petición que acepta el servidor en productos y pedidos. */
export const MAX_ROWS = 200;

/**
 * Trae una lista completa cuando la pantalla la necesita entera (Vender, pedidos abiertos). El
 * servidor corta en 200 por petición: pedir más no da error, solo devuelve menos.
 */
export async function fetchAll<T>(fetchPage: (page: number, limit: number) => Promise<{ data: T[]; total: number }>): Promise<{ data: T[]; total: number }> {
  const first = await fetchPage(1, MAX_ROWS);
  const pages = Math.ceil(first.total / MAX_ROWS);
  if (pages <= 1) return first;
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => fetchPage(i + 2, MAX_ROWS)));
  return { data: [first, ...rest].flatMap((p) => p.data), total: first.total };
}

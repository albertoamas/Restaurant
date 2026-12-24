/**
 * Clave de la venta en curso. Si la respuesta se pierde (se cortó internet) y se vuelve a cobrar lo
 * mismo, el servidor reconoce la clave y devuelve el pedido ya creado en vez de duplicarlo.
 * Cambia si cambia la venta, y se descarta al vaciar el carrito: la siguiente venta es otra, aunque
 * lleve los mismos productos.
 */
let current: { sale: string; key: string } | null = null;

/** `crypto.randomUUID` no existe en http por la red local; `getRandomValues` sí. */
function randomKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function saleKeyFor(sale: unknown): string {
  const text = JSON.stringify(sale);
  if (current?.sale !== text) current = { sale: text, key: randomKey() };
  return current.key;
}

export function resetSaleKey(): void {
  current = null;
}

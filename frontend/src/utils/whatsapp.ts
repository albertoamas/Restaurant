/** WhatsApp guardado (591XXXXXXXX) como se escribe en Bolivia: sin el 591. */
export const editablePhone = (w: string | null) => (w && w.startsWith('591') && w.length === 11 ? w.slice(3) : w ?? '');

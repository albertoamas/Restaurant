import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { usePwaUpdate } from '../../hooks/usePwaUpdate';
import { PRERENDER_PAGES } from '../../seo-pages';
import { useCartStore } from '../../store/cart.store';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

/**
 * Aviso de versión nueva. Nunca recarga solo: actualizar recarga la página, y el carrito
 * vive solo en memoria (`cart.store` no persiste), así que con productos cargados el botón
 * queda bloqueado hasta que el pedido se cobre o se vacíe.
 *
 * En las páginas públicas (inicio, términos, privacidad) no hay nada que perder ni a quién
 * preguntarle: quien las visita no usa la app. Ahí se actualiza solo, sin aviso.
 */
const PUBLIC_PATHS: ReadonlySet<string> = new Set(PRERENDER_PAGES.map((p) => p.path));

export function PwaUpdatePrompt() {
  const { needRefresh, update, dismiss } = usePwaUpdate();
  const cartCount = useCartStore((s) => s.items.length);
  const isPublic = PUBLIC_PATHS.has(useLocation().pathname);
  const autoUpdated = useRef(false);

  useEffect(() => {
    if (!needRefresh || !isPublic || autoUpdated.current) return;
    autoUpdated.current = true;
    void update();
  }, [needRefresh, isPublic, update]);

  if (!needRefresh || isPublic) return null;

  const blockedByCart = cartCount > 0;

  return (
    <div
      data-print-hide
      role="status"
      aria-live="polite"
      className="fixed z-[60] bottom-[calc(1rem+var(--bottom-nav))] left-4 right-4 sm:left-auto sm:w-96 rounded-card border border-line bg-surface-card shadow-floating p-4 animate-slide"
    >
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-2 text-main">
          <Icon name="refresh" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-main">
            Hay una versión nueva
          </p>
          <p className="mt-0.5 text-label text-soft">
            {blockedByCart
              ? 'Termina o vacía el pedido en curso para actualizar: al recargar se perdería el carrito.'
              : 'Actualizar recarga la página en un segundo.'}
          </p>
          <div className="flex justify-end gap-2 mt-3">
            <Button variant="ghost" size="sm" onClick={dismiss}>
              Más tarde
            </Button>
            <Button size="sm" onClick={update} disabled={blockedByCart}>
              Actualizar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

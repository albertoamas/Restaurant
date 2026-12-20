import { useEffect, useRef } from 'react';

/**
 * Marca la franja con `data-go` la primera vez que entra en pantalla: ahí arranca su animación
 * (landing.css). Sin IntersectionObserver (navegador viejo, tests) se marca de una vez.
 */
export function useReveal<T extends HTMLElement>(threshold = 0.3) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.go = '';
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        el.dataset.go = '';
        io.disconnect();
      }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return ref;
}

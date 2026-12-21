import { useEffect, useState } from 'react';
import { whatsappUrl } from '../../contact';
import { Icon } from '../ui/Icon';

const MESSAGE = 'Hola, tengo una consulta sobre YankoPOS.';
const CLOSED_KEY = 'yp_wa_bubble_closed';
const BUBBLE_DELAY_MS = 4000;

/** Logo de WhatsApp (globo con teléfono), en blanco sobre el verde de la marca. */
function WhatsAppGlyph() {
  return (
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.9c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8.1 8.1 0 1 1 12 20.1zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}

/**
 * Botón flotante de WhatsApp de las páginas públicas (inicio, términos, privacidad), nunca de la
 * app. La nube "¿Tienes dudas?" aparece a los pocos segundos; si la cierran, no vuelve en esa
 * visita (sessionStorage).
 */
export function WhatsAppFab() {
  const [bubble, setBubble] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CLOSED_KEY)) return;
    } catch { /* sin storage: se muestra igual */ }
    const t = setTimeout(() => setBubble(true), BUBBLE_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  const close = () => {
    setBubble(false);
    try { sessionStorage.setItem(CLOSED_KEY, '1'); } catch { /* sin storage: solo esta vez */ }
  };

  const href = whatsappUrl(MESSAGE);

  return (
    // El contenedor mide lo que el botón: la nube flota encima (celular) o al lado, sin moverlo.
    <div className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 size-15 sm:right-6 sm:bottom-6">
      {bubble && (
        <div className="absolute right-0 bottom-full mb-3 w-max max-w-[240px] animate-[slide-up_0.3s_ease-out] rounded-2xl sm:top-1/2 sm:right-full sm:bottom-auto sm:mr-3 sm:mb-0 sm:-translate-y-1/2 bg-surface-card py-3 pr-9 pl-4 text-main shadow-overlay motion-reduce:animate-none">
          <a href={href} target="_blank" rel="noopener noreferrer" className="block text-body leading-snug">
            <span className="block font-bold">¿Tienes dudas?</span>
            Escríbenos, te respondemos al toque.
          </a>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar mensaje"
            className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
          >
            <Icon name="x" size={14} />
          </button>
          {/* Pico de la nube: hacia abajo en celular, hacia el botón en pantallas anchas. */}
          <span aria-hidden="true" className="absolute right-6 -bottom-1.5 size-3 rotate-45 bg-surface-card sm:top-1/2 sm:right-[-6px] sm:bottom-auto sm:-mt-1.5" />
        </div>
      )}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escríbenos por WhatsApp"
        className={`grid size-15 place-items-center rounded-full bg-whatsapp text-white shadow-overlay transition-[scale] hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-whatsapp/40 motion-reduce:animate-none motion-reduce:transition-none ${bubble ? 'animate-[wa-hop_4s_ease-in-out_infinite]' : ''}`}
      >
        <WhatsAppGlyph />
      </a>
    </div>
  );
}

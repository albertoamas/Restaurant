import { useState } from 'react';
import { useTheme } from '../../hooks/useTheme';
import { isIos, isStandalone } from '../../utils/pwa-install';

/**
 * Color sólido bajo la hora y la batería en la app instalada en iPhone y iPad.
 *
 * Desde iOS 26 el sistema pone ahí un vidrio que empaña lo de abajo, salvo que en el borde superior
 * haya un elemento fijo, opaco y a todo el ancho: entonces extiende su `background-color`. WebKit
 * lee ese color del estilo, no de los píxeles, y por eso `bg-clip-text` lo deja invisible sin
 * perder el efecto. Reglas: https://github.com/rexdotsh/ios-pwa-top-blur
 *
 * - Más de 10 px de alto, o WebKit no lee el color. Sin `env(safe-area-inset-top)`: aquí vale 0.
 * - Por encima de todo: si no, el fondo oscuro de un modal teñiría la barra.
 * - `key` con el tema: iOS retiene el color mientras el elemento siga montado.
 *
 * Una por pantalla, con el color de su franja superior.
 */
export function StatusBarFill({ className }: { className: string }) {
  const [active] = useState(() => isStandalone(window) && isIos(navigator));
  const { theme } = useTheme();
  if (!active) return null;
  return (
    <div
      key={theme}
      aria-hidden="true"
      data-print-hide
      data-status-bar-fill
      className={`pointer-events-none fixed inset-x-0 top-0 z-[2147483647] h-3 bg-clip-text ${className}`}
    />
  );
}

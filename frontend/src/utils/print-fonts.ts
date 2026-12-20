import plexMono600 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2?url';
import plexMono700 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff2?url';
import condensed700 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2?url';
import condensed800 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2?url';
import barlow400 from '@fontsource/barlow/files/barlow-latin-400-normal.woff2?url';
import barlow600 from '@fontsource/barlow/files/barlow-latin-600-normal.woff2?url';

/**
 * Fuentes de la marca para los documentos impresos (iframe de `printDocument`). Son archivos
 * propios de la app, no de Google: se imprimen igual sin internet y la CSP (`font-src 'self'`)
 * los permite. Si una impresora o un navegador las ignora, cada regla trae su respaldo.
 */
const face = (family: string, weight: number, url: string) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url('${url}') format('woff2')}`;

export const PRINT_FONTS_CSS = [
  face('IBM Plex Mono', 600, plexMono600),
  face('IBM Plex Mono', 700, plexMono700),
  face('Barlow Condensed', 700, condensed700),
  face('Barlow Condensed', 800, condensed800),
  face('Barlow', 400, barlow400),
  face('Barlow', 600, barlow600),
].join('');

/** Tope de espera a las fuentes: si no llegan, se imprime con las de respaldo. */
const FONTS_TIMEOUT_MS = 1500;

/** Espera a que el documento termine de cargar las fuentes que usa, con tope. */
export function printFontsReady(win: Window): Promise<unknown> {
  const fonts = win.document.fonts;
  if (!fonts) return Promise.resolve();
  return Promise.race([
    fonts.ready,
    new Promise((resolve) => setTimeout(resolve, FONTS_TIMEOUT_MS)),
  ]);
}

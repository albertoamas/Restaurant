// Genera el HTML de las páginas públicas (landing, términos, privacidad) después de `vite build`.
// Compila src/entry-prerender.tsx para Node, lo dibuja con React y escribe dist/pre/<pagina>.html
// con su título, descripción y URL canónica. nginx sirve esos archivos en /, /terminos y
// /privacidad; el resto de rutas recibe dist/index.html (la app vacía, marcada noindex).
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = 'https://yankopos.com';
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist`;
const ssrOut = `${root}node_modules/.prerender`;

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  plugins: [react()],
  build: {
    ssr: 'src/entry-prerender.tsx',
    outDir: ssrOut,
    emptyOutDir: true,
  },
});

const { render, PRERENDER_PAGES } = await import(pathToFileURL(`${ssrOut}/entry-prerender.js`).href);

const shell = await readFile(`${dist}/index.html`, 'utf8');
if (!shell.includes('<div id="root"></div>')) throw new Error('dist/index.html sin <div id="root"></div>');

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escapeText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Reemplaza el contenido de una etiqueta que debe existir exactamente una vez. */
function swap(html, pattern, replacement) {
  const matches = html.match(new RegExp(pattern, 'g'));
  if (matches?.length !== 1) throw new Error(`index.html: se esperaba una vez ${pattern}`);
  return html.replace(new RegExp(pattern), replacement);
}

await mkdir(`${dist}/pre`, { recursive: true });
for (const page of PRERENDER_PAGES) {
  const url = `${SITE}${page.path}`;
  let html = shell;
  html = swap(html, '<title>[^<]*</title>', `<title>${escapeText(page.title)}</title>`);
  html = swap(html, '<meta name="description" content="[^"]*" />', `<meta name="description" content="${escapeAttr(page.description)}" />`);
  html = swap(html, '<link rel="canonical" href="[^"]*" />', `<link rel="canonical" href="${url}" />`);
  html = swap(html, '<meta property="og:url" content="[^"]*" />', `<meta property="og:url" content="${url}" />`);
  html = swap(html, '<meta property="og:title" content="[^"]*" />', `<meta property="og:title" content="${escapeAttr(page.title)}" />`);
  html = swap(html, '<meta property="og:description" content="[^"]*" />', `<meta property="og:description" content="${escapeAttr(page.description)}" />`);
  html = html.replace('<div id="root"></div>', `<div id="root">${render(page.path)}</div>`);
  await writeFile(`${dist}/pre/${page.file}`, html);
  console.log(`prerender: ${page.path} en dist/pre/${page.file} (${Math.round(html.length / 1024)} KB)`);
}

// La app vacía (rutas privadas, service worker) no lleva URL canónica: va con noindex desde nginx.
await writeFile(`${dist}/index.html`, swap(shell, '\\s*<link rel="canonical" href="[^"]*" />', ''));
await rm(ssrOut, { recursive: true, force: true });

// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PRERENDER_PAGES } from './seo-pages';

/**
 * nginx decide qué ve Google: las páginas públicas pre-renderizadas, las rutas de la app (200,
 * noindex) y todo lo demás (404). Estas listas viven en archivos que no se importan entre sí.
 */
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

const nginx    = read('../nginx.conf');
const appTsx   = read('./App.tsx');
const sitemap  = read('../public/sitemap.xml');
const indexHtml = read('../index.html');

const publicPaths = PRERENDER_PAGES.map((p) => p.path);

describe('rutas de App.tsx en nginx', () => {
  const appRegex = nginx.match(/location ~ \^\/\(([^)]+)\)\(\/\|\$\) \{\s*rewrite \^ \/index\.html last;/);
  const appSegments = new Set(appRegex?.[1]?.split('|') ?? []);

  it('nginx tiene la lista de rutas de la app', () => {
    expect(appSegments.size).toBeGreaterThan(0);
  });

  const routes = [...appTsx.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]!);
  const firstSegments = [...new Set(routes.filter((r) => !publicPaths.some((p) => p === r))
    .map((r) => r.split('/')[1]!)
    .filter((s) => s && s !== 'dev'))]; // /dev/kit solo existe en desarrollo

  it.each(firstSegments)('/%s responde con la app (200), no con 404', (segment) => {
    expect(appSegments, `Agregar "${segment}" a la location de rutas de la app en frontend/nginx.conf`).toContain(segment);
  });
});

describe('páginas públicas', () => {
  it.each(PRERENDER_PAGES.map((p) => [p.path, p.file]))('%s se sirve desde dist/pre/%s', (path, file) => {
    if (path === '/') {
      expect(nginx).toContain('try_files /pre/index.html /index.html;');
    } else {
      const m = nginx.match(/location ~ \^\/\(([^)]+)\)\$ \{\s*try_files \/pre\/\$1\.html/);
      expect(m?.[1]?.split('|')).toContain(path.slice(1));
      expect(file).toBe(`${path.slice(1)}.html`);
    }
  });

  it('el sitemap lista exactamente las páginas públicas', () => {
    const locs = [...sitemap.matchAll(/<loc>https:\/\/yankopos\.com([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual([...publicPaths].sort());
  });

  it.each([
    /<title>[^<]*<\/title>/g,
    /<meta name="description" content="[^"]*" \/>/g,
    /<link rel="canonical" href="[^"]*" \/>/g,
    /<meta property="og:url" content="[^"]*" \/>/g,
    /<meta property="og:title" content="[^"]*" \/>/g,
    /<meta property="og:description" content="[^"]*" \/>/g,
  ])('index.html tiene %s una sola vez (prerender.mjs la reemplaza)', (re) => {
    expect(indexHtml.match(re)).toHaveLength(1);
  });

  it('los títulos y descripciones caben en el resultado de Google', () => {
    for (const p of PRERENDER_PAGES) {
      expect(p.title.length, p.path).toBeLessThanOrEqual(60);
      expect(p.description.length, p.path).toBeLessThanOrEqual(160);
    }
  });
});

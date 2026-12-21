/**
 * Páginas públicas que se generan como HTML al compilar (scripts/prerender.mjs con
 * src/entry-prerender.tsx), para que Google y las vistas previas de WhatsApp o Facebook
 * lean el texto sin ejecutar JavaScript. En el navegador la app las vuelve a dibujar igual con `createRoot`.
 *
 * `file` es la ruta dentro de dist/pre/ que nginx sirve para `path` (frontend/nginx.conf).
 * Una página nueva va aquí, en el render de entry-prerender.tsx, en public/sitemap.xml y en
 * nginx (src/seo.spec.ts vigila las dos últimas).
 */
export const PRERENDER_PAGES = [
  {
    path: '/',
    file: 'index.html',
    title: 'YankoPOS: sistema de caja para restaurantes en Bolivia',
    description:
      'Cobra en efectivo, QR o transferencia desde el celular o la tablet. Controla tu caja, tus pedidos y tus ganancias. Desde Bs 220 al mes. Pide tu demo.',
  },
  {
    path: '/terminos',
    file: 'terminos.html',
    title: 'Términos y condiciones: YankoPOS',
    description: 'Las reglas para usar YankoPOS: quién lo ofrece, cómo se contrata y qué se espera de cada parte.',
  },
  {
    path: '/privacidad',
    file: 'privacidad.html',
    title: 'Política de privacidad: YankoPOS',
    description:
      'Qué datos guarda YankoPOS, para qué los usa, con quién los comparte y cómo puedes pedir que los corrijamos o borremos.',
  },
] as const;

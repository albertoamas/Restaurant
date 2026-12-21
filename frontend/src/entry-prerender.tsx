import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LandingPage } from './pages/LandingPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';

export { PRERENDER_PAGES } from './seo-pages';

/** HTML de una página pública, para scripts/prerender.mjs. */
export function render(path: string): string {
  // Sin red al compilar: las consultas (precios de los planes) quedan en su estado de carga.
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  return renderToString(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <StaticRouter location={path}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/terminos" element={<TermsPage />} />
            <Route path="/privacidad" element={<PrivacyPage />} />
          </Routes>
        </StaticRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
}

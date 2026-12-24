import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { queryClient } from './lib/query-client';
import { hasHomeIndicator, initPwaInstall } from './utils/pwa-install';
import { PwaUpdatePrompt } from './components/pwa/PwaUpdatePrompt';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { IosInstallHelp } from './components/pwa/InstallAppMenuItem';
// Letras de la marca servidas desde el propio servidor: sin Google Fonts y compatibles con la CSP.
// Solo el subconjunto latino (incluye ñ y tildes) y los pesos que usa la app. Plex Mono, solo tickets.
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/caveat/latin-500.css';
import './styles/index.css';

// Antes del primer render: `beforeinstallprompt` puede dispararse antes de que monte el menú.
initPwaInstall();
if (hasHomeIndicator(window)) document.documentElement.dataset.homeIndicator = '';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
        <OfflineBanner />
        <PwaUpdatePrompt />
        <IosInstallHelp />
      </BrowserRouter>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </React.StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';
import { AuthGate } from './components/AuthGate';
import { I18nProvider } from './i18n/I18nProvider';
import { AuthProvider } from './lib/AuthProvider';
import { EcmrStoreProvider } from './modules/ecmr/EcmrStore';
import { TenantProvider } from './lib/useTenant';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AuthProvider>
        <AuthGate>
          <TenantProvider>
            <EcmrStoreProvider>
              <App />
            </EcmrStoreProvider>
          </TenantProvider>
        </AuthGate>
      </AuthProvider>
    </I18nProvider>
  </StrictMode>,
);

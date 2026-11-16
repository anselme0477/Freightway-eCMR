import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { EcmrStoreProvider } from './modules/ecmr/EcmrStore';
import { TenantProvider } from './lib/useTenant';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <TenantProvider>
        <EcmrStoreProvider>
          <App />
        </EcmrStoreProvider>
      </TenantProvider>
    </I18nProvider>
  </StrictMode>,
);

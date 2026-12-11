import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { initPwaServiceWorker } from './lib/pwaRuntime';
import './index.css';

initPwaServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary scopeLabelAr="التطبيق">
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);

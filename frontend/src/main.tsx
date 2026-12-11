import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createApi } from './api/client';
import { SESSION_EXPIRED_EVENT, loadSession } from './auth/session';
import './index.css';

const api = createApi({
  // Empty in development (Vite proxies /api); set VITE_API_URL when the API is hosted elsewhere.
  baseUrl: import.meta.env.VITE_API_URL ?? '',
  getToken: () => loadSession()?.token ?? null,
  onUnauthorized: () => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App api={api} />
  </StrictMode>,
);

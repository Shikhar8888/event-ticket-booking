import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ApiProvider } from './api/ApiContext';
import type { Api } from './api/client';
import { AuthProvider } from './auth/AuthContext';
import { GuestOnly, Layout, RequireAuth } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

/** Providers and routes. Every page except login/register requires a session (the API protects them too). */
export function App({ api }: { api: Api }) {
  return (
    <ApiProvider api={api}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<GuestOnly />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>
              <Route element={<RequireAuth />}>
                <Route element={<Layout />}>
                  <Route path="/" element={<EventsPage />} />
                  <Route path="/bookings" element={<MyBookingsPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ApiProvider>
  );
}

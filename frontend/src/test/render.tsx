import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Api } from '../api/client';
import type { User } from '../api/types';
import { ApiProvider } from '../api/ApiContext';
import { AuthProvider } from '../auth/AuthContext';
import { saveSession } from '../auth/session';
import { ToastProvider } from '../components/Toast';
import { fakeApi } from './fixtures';

interface Options {
  api?: Api;
  user?: User | null;
  route?: string;
  /** Extra routes to render next to the one under test (e.g. a stub home page). */
  extraRoutes?: { path: string; element: ReactElement }[];
  path?: string;
}

/** Renders `ui` with the same providers the real app uses. */
export function renderWithProviders(ui: ReactElement, { api = fakeApi(), user = null, route = '/', extraRoutes = [], path = route }: Options = {}) {
  if (user) saveSession({ token: 'test-token', user });
  const result = render(
    <ApiProvider api={api}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={path} element={ui} />
              {extraRoutes.map((r) => (
                <Route key={r.path} path={r.path} element={r.element} />
              ))}
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </ApiProvider>,
  );
  return { api, user: userEvent.setup(), ...result };
}

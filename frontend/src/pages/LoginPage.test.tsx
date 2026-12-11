import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { loadSession } from '../auth/session';
import { fakeApi, regularUser } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

const home = { path: '/', element: <p>Home page</p> };

describe('LoginPage', () => {
  it('logs in, stores the session and goes to the events page', async () => {
    const api = fakeApi({ login: vi.fn().mockResolvedValue({ token: 'jwt-token', user: regularUser }) });
    const { user } = renderWithProviders(<LoginPage />, { api, route: '/login', extraRoutes: [home] });

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'secret123' });
    expect(loadSession()).toEqual({ token: 'jwt-token', user: regularUser });
  });

  it('shows the error message for bad credentials', async () => {
    const api = fakeApi({ login: vi.fn().mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password')) });
    const { user } = renderWithProviders(<LoginPage />, { api, route: '/login' });

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(loadSession()).toBeNull();
  });
});

describe('RegisterPage', () => {
  it('registers a new account and signs the user in', async () => {
    const api = fakeApi({ register: vi.fn().mockResolvedValue({ token: 'jwt-token', user: regularUser }) });
    const { user } = renderWithProviders(<RegisterPage />, { api, route: '/register', extraRoutes: [home] });

    await user.type(screen.getByLabelText(/full name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/^email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'secret123' });
  });

  it('checks that the passwords match before calling the API', async () => {
    const api = fakeApi();
    const { user } = renderWithProviders(<RegisterPage />, { api, route: '/register' });

    await user.type(screen.getByLabelText(/full name/i), 'Ada');
    await user.type(screen.getByLabelText(/^email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'different1');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);
    expect(api.register).not.toHaveBeenCalled();
  });
});

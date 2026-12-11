import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LogoutIcon, TicketIcon } from './icons';

/** Redirects to /login (remembering where the user was going) unless logged in. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Sends logged-in users away from the login and register pages. */
export function GuestOnly() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-ink text-white' : 'text-stone-600 hover:bg-stone-200/60 hover:text-ink'
  }`;

/** App chrome for logged-in pages: top bar with navigation and the user menu. */
export function Layout() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold text-ink">
            <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-white">
              <TicketIcon className="size-4" />
            </span>
            <span className="hidden sm:inline">Stagepass</span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navClass}>
              My bookings
            </NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden text-right md:block">
              <p className="text-sm leading-tight font-semibold text-ink">{user?.name}</p>
              <p className="text-xs leading-tight text-stone-500">{isAdmin ? 'Administrator' : user?.email}</p>
            </div>
            {isAdmin && (
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700 md:hidden">Admin</span>
            )}
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-200/60 hover:text-ink"
            >
              <LogoutIcon className="size-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-stone-200 py-8 text-center text-xs text-stone-500">
        Stagepass · Event Ticket Booking System
      </footer>
    </div>
  );
}

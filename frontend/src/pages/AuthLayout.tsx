import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TicketIcon } from '../components/icons';

/** Split-screen shell for the login and registration pages. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-32 -right-32 size-96 rounded-full bg-brand-500/40 blur-3xl" aria-hidden />
        <div className="absolute bottom-0 -left-24 size-80 rounded-full bg-fuchsia-500/30 blur-3xl" aria-hidden />
        <Link to="/" className="relative flex items-center gap-2 font-display text-2xl font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-500">
            <TicketIcon className="size-5" />
          </span>
          Stagepass
        </Link>
        <div className="relative space-y-6">
          <p className="font-display text-5xl leading-tight font-extrabold">
            Concerts, conferences, <span className="text-brand-500">big games</span> and opening nights.
          </p>
          <p className="max-w-md text-lg text-stone-300">One place to find what’s on and lock in your seats before they’re gone.</p>
        </div>
        <p className="relative text-sm text-stone-400">Instant confirmation · Free cancellation before showtime</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold lg:hidden">
              <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-white">
                <TicketIcon className="size-4" />
              </span>
              Stagepass
            </Link>
            <h1 className="font-display text-4xl font-bold text-ink">{title}</h1>
            <p className="text-stone-600">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

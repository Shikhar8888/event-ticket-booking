import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="py-24 text-center">
      <p className="font-display text-7xl font-extrabold text-brand-500">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">This page isn’t on the programme</h1>
      <Link to="/" className="mt-8 inline-block rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600">
        Back to events
      </Link>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../api/ApiContext';
import type { Booking } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ClockIcon, PinIcon } from '../components/icons';
import { useToast } from '../components/Toast';
import { ErrorAlert, Spinner, errorMessage } from '../components/ui';
import { CATEGORY_STYLES } from '../lib/categories';
import { canCancel, formatEventDate, formatPrice, hasStarted } from '../lib/eventRules';
import { useNow } from '../lib/useNow';

/** The logged-in user's bookings, with Cancel on those that can still be cancelled. */
export function MyBookingsPage() {
  const api = useApi();
  const toast = useToast();
  const now = useNow();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<Booking | null>(null);

  useEffect(() => {
    api
      .myBookings()
      .then(setBookings)
      .catch((e: unknown) => {
        setError(errorMessage(e));
        setBookings([]);
      });
  }, [api]);

  const cancel = async (booking: Booking) => {
    const updated = await api.cancelBooking(booking.id);
    setBookings((list) => list?.map((b) => (b.id === updated.id ? updated : b)) ?? null);
    setCancelling(null);
    toast(`Cancelled your booking for ${booking.event.name}`);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-4xl font-extrabold text-ink sm:text-5xl">My bookings</h1>
        <p className="text-stone-600">Your tickets, newest first. You can cancel any time before the event starts.</p>
      </div>

      {error && <ErrorAlert message={error} />}

      {bookings === null ? (
        <Spinner label="Loading your bookings" />
      ) : bookings.length === 0 && !error ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-300 px-6 py-16 text-center">
          <p className="font-display text-2xl font-semibold text-ink">No bookings yet</p>
          <p className="mt-2 text-stone-600">When you book tickets they’ll show up here.</p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((booking) => (
            <BookingRow key={booking.id} booking={booking} now={now} onCancel={() => setCancelling(booking)} />
          ))}
        </ul>
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={
            <>
              Your {cancelling.tickets} {cancelling.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
              <strong className="text-ink">{cancelling.event.name}</strong> will be released.
            </>
          }
          confirmLabel="Yes, cancel"
          cancelLabel="Keep booking"
          onConfirm={() => cancel(cancelling)}
          onClose={() => setCancelling(null)}
        />
      )}
    </div>
  );
}

function BookingRow({ booking, now, onCancel }: { booking: Booking; now: Date; onCancel: () => void }) {
  const style = CATEGORY_STYLES[booking.event.category];
  const cancelled = booking.status === 'cancelled';
  const started = hasStarted(booking.event.startsAt, now);

  return (
    <li
      className={`flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 sm:flex-row ${cancelled ? 'opacity-75' : ''}`}
    >
      <div className={`h-2 bg-gradient-to-r sm:h-auto sm:w-2 sm:bg-gradient-to-b ${style.stub}`} aria-hidden />
      <div className="flex flex-1 flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {cancelled ? (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Cancelled</span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Confirmed</span>
            )}
            {started && !cancelled && (
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">Event started</span>
            )}
            <span className="font-mono text-xs text-stone-400">BK-{String(booking.id).padStart(6, '0')}</span>
          </div>
          <h3 className={`font-display text-xl font-semibold text-ink ${cancelled ? 'line-through decoration-stone-400' : ''}`}>
            {booking.event.name}
          </h3>
          <div className="flex flex-col gap-1 text-sm text-stone-600 sm:flex-row sm:gap-4">
            <span className="flex items-center gap-1.5">
              <ClockIcon className="size-4 text-stone-400" />
              {formatEventDate(booking.event.startsAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <PinIcon className="size-4 text-stone-400" />
              {booking.event.venue}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-6 sm:justify-end">
          <div className="text-right">
            <p className="text-sm text-stone-500">
              {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} × {formatPrice(booking.unitPrice)}
            </p>
            <p className="font-display text-2xl font-bold text-ink">{formatPrice(booking.totalPrice)}</p>
          </div>
          {canCancel(booking, now) && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50"
            >
              Cancel booking
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

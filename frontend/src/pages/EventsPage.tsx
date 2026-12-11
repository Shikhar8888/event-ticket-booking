import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../api/ApiContext';
import type { EventInput, EventItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AddSeatsDialog } from '../components/AddSeatsDialog';
import { BookingDialog } from '../components/BookingDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventCard } from '../components/EventCard';
import { EMPTY_FILTERS, EventFilters, hasFilters, type Filters } from '../components/EventFilters';
import { EventFormDialog } from '../components/EventFormDialog';
import { PlusIcon } from '../components/icons';
import { useToast } from '../components/Toast';
import { Button, ErrorAlert, Spinner, errorMessage } from '../components/ui';

/** Which dialog is open, and for which event. */
type Modal =
  | { kind: 'book'; event: EventItem }
  | { kind: 'create' }
  | { kind: 'edit'; event: EventItem }
  | { kind: 'delete'; event: EventItem }
  | { kind: 'add-seats'; event: EventItem }
  | null;

/** Dashboard: upcoming events with search, booking and (for admins) management. */
export function EventsPage() {
  const api = useApi();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<Modal>(null);

  const load = useCallback(async () => {
    try {
      setError('');
      setEvents(await (hasFilters(filters) ? api.searchEvents(filters) : api.listEvents()));
    } catch (e) {
      setError(errorMessage(e));
      setEvents([]);
    }
  }, [api, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const close = useCallback(() => setModal(null), []);

  /** Runs an action from a dialog, then closes it, confirms with a toast and refreshes the list. */
  const complete = async (action: Promise<unknown>, message: string) => {
    await action;
    setModal(null);
    toast(message);
    await load();
  };

  const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-semibold tracking-widest text-brand-600 uppercase">
            {user ? `Hi ${user.name.split(' ')[0]}` : 'Welcome'}
          </p>
          <h1 className="font-display text-4xl leading-tight font-extrabold text-ink sm:text-5xl">
            Find your next <span className="text-brand-500">night out.</span>
          </h1>
          <p className="max-w-xl text-stone-600">
            Browse upcoming concerts, conferences, sports and theatre, and book seats in a couple of taps.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setModal({ kind: 'create' })} className="self-start md:self-auto">
            <PlusIcon className="size-4" /> New event
          </Button>
        )}
      </section>

      <EventFilters applied={filters} onApply={setFilters} />

      {error && <ErrorAlert message={error} />}

      {events === null ? (
        <Spinner label="Loading events" />
      ) : events.length === 0 && !error ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-300 px-6 py-16 text-center">
          <p className="font-display text-2xl font-semibold text-ink">No events found</p>
          <p className="mt-2 text-stone-600">
            {hasFilters(filters)
              ? 'Try widening your search or clearing the filters.'
              : 'There are no upcoming events yet. Check back soon!'}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-stone-500" aria-live="polite">
            {plural(events.length, 'event')}
          </p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isAdmin={isAdmin}
                onBook={(e) => setModal({ kind: 'book', event: e })}
                onEdit={(e) => setModal({ kind: 'edit', event: e })}
                onDelete={(e) => setModal({ kind: 'delete', event: e })}
                onAddSeats={(e) => setModal({ kind: 'add-seats', event: e })}
              />
            ))}
          </div>
        </>
      )}

      {modal?.kind === 'book' && (
        <BookingDialog
          event={modal.event}
          onClose={close}
          onConfirm={(tickets) =>
            complete(api.bookEvent(modal.event.id, tickets), `Booked ${plural(tickets, 'ticket')} for ${modal.event.name}`)
          }
        />
      )}
      {modal?.kind === 'create' && (
        <EventFormDialog onClose={close} onSubmit={(input: EventInput) => complete(api.createEvent(input), `Created ${input.name}`)} />
      )}
      {modal?.kind === 'edit' && (
        <EventFormDialog
          event={modal.event}
          onClose={close}
          onSubmit={(input) => complete(api.updateEvent(modal.event.id, input), `Saved changes to ${input.name}`)}
        />
      )}
      {modal?.kind === 'add-seats' && (
        <AddSeatsDialog
          event={modal.event}
          onClose={close}
          onSubmit={(seats) => complete(api.addSeats(modal.event.id, seats), `Added ${plural(seats, 'seat')} to ${modal.event.name}`)}
        />
      )}
      {modal?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete event?"
          message={
            <>
              <strong className="text-ink">{modal.event.name}</strong> and all of its bookings will be permanently removed.
            </>
          }
          confirmLabel="Delete event"
          onConfirm={() => complete(api.deleteEvent(modal.event.id), `Deleted ${modal.event.name}`)}
          onClose={close}
        />
      )}
    </div>
  );
}

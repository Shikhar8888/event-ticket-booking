import type { EventItem } from '../api/types';
import { CATEGORY_STYLES } from '../lib/categories';
import { bookingBlockReason, dateBadge, formatEventDate, formatPrice } from '../lib/eventRules';
import { useNow } from '../lib/useNow';
import { ClockIcon, PencilIcon, PinIcon, SeatIcon, TicketIcon, TrashIcon } from './icons';

/** At or below this many seats the card shows a "only N left" warning. */
const LOW_SEATS = 10;

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
}

/** An event drawn as a ticket: a coloured date stub, a perforation, and the details. */
export function EventCard({ event, isAdmin, onBook, onEdit, onDelete, onAddSeats }: EventCardProps) {
  const now = useNow();
  const blocked = bookingBlockReason(event, now);
  const style = CATEGORY_STYLES[event.category];
  const badge = dateBadge(event.startsAt);

  return (
    <article className="group relative flex overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-stone-300/40">
      {/* Date stub */}
      <div className={`relative flex w-20 shrink-0 flex-col items-center justify-center bg-gradient-to-b text-white sm:w-24 ${style.stub}`}>
        <span className="text-xs font-semibold tracking-widest opacity-90">{badge.month}</span>
        <span className="font-display text-4xl leading-none font-extrabold">{badge.day}</span>
        <span className="mt-1 text-xs opacity-90">{badge.weekday}</span>
      </div>

      {/* Perforation with notches */}
      <div className="relative w-0 border-l-2 border-dashed border-stone-200" aria-hidden>
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-paper" />
        <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-paper" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>{style.label}</span>
          <span className="font-mono text-[11px] tracking-wide text-stone-400">{event.code}</span>
        </div>

        <div>
          <h3 className="font-display text-xl leading-tight font-semibold text-ink">{event.name}</h3>
          {event.description && <p className="mt-1 line-clamp-2 text-sm text-stone-500">{event.description}</p>}
        </div>

        <ul className="space-y-1 text-sm text-stone-600">
          <li className="flex items-center gap-2">
            <PinIcon className="size-4 shrink-0 text-stone-400" />
            <span className="truncate">{event.venue}</span>
          </li>
          <li className="flex items-center gap-2">
            <ClockIcon className="size-4 shrink-0 text-stone-400" />
            <span>{formatEventDate(event.startsAt)}</span>
          </li>
        </ul>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-2">
          <div>
            <p className="font-display text-2xl font-bold text-ink">{formatPrice(event.ticketPrice)}</p>
            <SeatsLabel seats={event.seatsAvailable} />
          </div>
          <button
            type="button"
            onClick={() => onBook(event)}
            disabled={blocked !== null}
            className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
          >
            <TicketIcon className="size-4" />
            {blocked === 'started' ? 'Started' : blocked === 'sold-out' ? 'Sold out' : 'Book tickets'}
          </button>
        </div>

        {isAdmin && (
          <div className="-mx-5 -mb-5 flex gap-1 border-t border-stone-100 bg-stone-50/70 px-3 py-2">
            <AdminAction label={`Edit ${event.name}`} onClick={() => onEdit(event)}>
              <PencilIcon className="size-4" /> Edit
            </AdminAction>
            <AdminAction label={`Add seats to ${event.name}`} onClick={() => onAddSeats(event)}>
              <SeatIcon className="size-4" /> Add seats
            </AdminAction>
            <AdminAction label={`Delete ${event.name}`} onClick={() => onDelete(event)} danger>
              <TrashIcon className="size-4" /> Delete
            </AdminAction>
          </div>
        )}
      </div>
    </article>
  );
}

function SeatsLabel({ seats }: { seats: number }) {
  if (seats === 0) return <p className="text-xs font-semibold text-red-600">Sold out</p>;
  if (seats <= LOW_SEATS) {
    return <p className="text-xs font-semibold text-amber-700">Only {seats} {seats === 1 ? 'seat' : 'seats'} left</p>;
  }
  return <p className="text-xs text-stone-500">{seats.toLocaleString('en-IN')} seats left</p>;
}

function AdminAction({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-stone-600 hover:bg-white hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

import { useState } from 'react';
import type { EventItem } from '../api/types';
import { formatEventDate, formatPrice, maxTicketsFor } from '../lib/eventRules';
import { Dialog } from './Dialog';
import { MinusIcon, PlusIcon } from './icons';
import { Button, ErrorAlert, errorMessage } from './ui';

interface BookingDialogProps {
  event: EventItem;
  onClose: () => void;
  /** Performs the booking; a rejection's message is shown in the dialog. */
  onConfirm: (tickets: number) => Promise<void>;
}

/** Lets the user pick how many tickets to book and shows the running total. */
export function BookingDialog({ event, onClose, onConfirm }: BookingDialogProps) {
  const max = maxTicketsFor(event);
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const total = Math.round(event.ticketPrice * 100 * tickets) / 100;

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm(tickets);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Book tickets" description={<span className="font-medium text-ink">{event.name}</span>} onClose={onClose}>
      <div className="space-y-6">
        <p className="text-sm text-stone-600">
          {event.venue} · {formatEventDate(event.startsAt)}
        </p>

        <div className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <div>
            <p className="text-sm font-medium text-ink">Tickets</p>
            <p className="text-xs text-stone-500">
              {formatPrice(event.ticketPrice)} each · max {max} per booking
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StepButton label="Remove a ticket" onClick={() => setTickets((n) => n - 1)} disabled={tickets <= 1 || busy}>
              <MinusIcon className="size-4" />
            </StepButton>
            <output aria-label="Number of tickets" aria-live="polite" className="w-8 text-center font-display text-2xl font-bold">
              {tickets}
            </output>
            <StepButton label="Add a ticket" onClick={() => setTickets((n) => n + 1)} disabled={tickets >= max || busy}>
              <PlusIcon className="size-4" />
            </StepButton>
          </div>
        </div>

        <div className="flex items-baseline justify-between border-t border-dashed border-stone-300 pt-4">
          <span className="text-sm text-stone-600">Total</span>
          <span data-testid="booking-total" className="font-display text-3xl font-bold text-ink">
            {formatPrice(total)}
          </span>
        </div>

        {error && <ErrorAlert message={error} />}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={busy}>
            {busy ? 'Booking…' : 'Confirm booking'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 place-items-center rounded-full bg-stone-100 text-ink transition hover:bg-brand-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

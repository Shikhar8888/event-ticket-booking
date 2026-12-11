import { useState, type FormEvent } from 'react';
import type { EventItem } from '../api/types';
import { Dialog } from './Dialog';
import { Button, ErrorAlert, Field, errorMessage, inputClass } from './ui';

interface AddSeatsDialogProps {
  event: EventItem;
  onClose: () => void;
  onSubmit: (seats: number) => Promise<void>;
}

/** Admin dialog to add capacity to an event. */
export function AddSeatsDialog({ event, onClose, onSubmit }: AddSeatsDialogProps) {
  const [seats, setSeats] = useState('50');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const count = Number(seats);
    if (!Number.isInteger(count) || count < 1) {
      setError('Enter a whole number of seats, at least 1');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(count);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Add seats"
      description={
        <>
          <span className="font-medium text-ink">{event.name}</span> currently has {event.seatsAvailable} seats available.
        </>
      }
      onClose={onClose}
      size="sm"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Seats to add" htmlFor="add-seats">
          <input id="add-seats" type="number" min="1" step="1" className={inputClass} value={seats} onChange={(e) => setSeats(e.target.value)} required />
        </Field>
        {error && <ErrorAlert message={error} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Adding…' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

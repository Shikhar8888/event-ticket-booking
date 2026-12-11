import { useState, type FormEvent } from 'react';
import { CATEGORIES, type Category, type EventInput, type EventItem } from '../api/types';
import { CATEGORY_STYLES } from '../lib/categories';
import { Dialog } from './Dialog';
import { Button, ErrorAlert, Field, errorMessage, inputClass } from './ui';

interface EventFormDialogProps {
  /** The event being edited; omit to create a new one. */
  event?: EventItem;
  onClose: () => void;
  onSubmit: (input: EventInput) => Promise<void>;
}

/** ISO string -> value for <input type="datetime-local"> in the viewer's time zone. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Admin form for creating or editing an event. */
export function EventFormDialog({ event, onClose, onSubmit }: EventFormDialogProps) {
  const editing = event !== undefined;
  const [form, setForm] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: (event?.category ?? 'concert') as Category,
    startsAt: event ? toLocalInput(event.startsAt) : '',
    ticketPrice: event ? String(event.ticketPrice) : '',
    seatsAvailable: event ? String(event.seatsAvailable) : '',
    description: event?.description ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const startsAt = new Date(form.startsAt);
    if (Number.isNaN(startsAt.getTime())) {
      setError('Please choose a valid date and time');
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        startsAt: startsAt.toISOString(),
        ticketPrice: Number(form.ticketPrice),
        seatsAvailable: Number(form.seatsAvailable),
        description: form.description.trim(),
      });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title={editing ? 'Edit event' : 'New event'} onClose={onClose} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Event code" htmlFor="ev-code" hint="Unique, e.g. ROCK-2030">
            <input id="ev-code" className={`${inputClass} font-mono uppercase`} value={form.code} onChange={set('code')} required maxLength={30} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Name" htmlFor="ev-name">
              <input id="ev-name" className={inputClass} value={form.name} onChange={set('name')} required maxLength={150} />
            </Field>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venue" htmlFor="ev-venue">
            <input id="ev-venue" className={inputClass} value={form.venue} onChange={set('venue')} required maxLength={150} />
          </Field>
          <Field label="Category" htmlFor="ev-category">
            <select id="ev-category" className={inputClass} value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_STYLES[c].label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date and time" htmlFor="ev-starts">
            <input id="ev-starts" type="datetime-local" className={inputClass} value={form.startsAt} onChange={set('startsAt')} required />
          </Field>
          <Field label="Ticket price (₹)" htmlFor="ev-price">
            <input id="ev-price" type="number" min="0" step="0.01" className={inputClass} value={form.ticketPrice} onChange={set('ticketPrice')} required />
          </Field>
          <Field label="Seats available" htmlFor="ev-seats">
            <input id="ev-seats" type="number" min="0" step="1" className={inputClass} value={form.seatsAvailable} onChange={set('seatsAvailable')} required />
          </Field>
        </div>
        <Field label="Description" htmlFor="ev-description" hint="Optional">
          <textarea id="ev-description" rows={3} className={inputClass} value={form.description} onChange={set('description')} maxLength={2000} />
        </Field>

        {error && <ErrorAlert message={error} />}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { daysFromNow, makeEvent } from '../test/fixtures';
import { EventCard } from './EventCard';

const handlers = () => ({ onBook: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onAddSeats: vi.fn() });

describe('EventCard', () => {
  it('shows the event details', () => {
    const event = makeEvent({ name: 'Jazz Night', venue: 'Blue Room', ticketPrice: 25, seatsAvailable: 42, category: 'concert' });
    render(<EventCard event={event} isAdmin={false} {...handlers()} />);

    expect(screen.getByRole('heading', { name: 'Jazz Night' })).toBeInTheDocument();
    expect(screen.getByText('Blue Room')).toBeInTheDocument();
    expect(screen.getByText('₹25.00')).toBeInTheDocument();
    expect(screen.getByText(/42 seats left/i)).toBeInTheDocument();
    expect(screen.getByText(/concert/i)).toBeInTheDocument();
  });

  it('calls onBook when the Book button is clicked', async () => {
    const event = makeEvent();
    const h = handlers();
    render(<EventCard event={event} isAdmin={false} {...h} />);

    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(h.onBook).toHaveBeenCalledWith(event);
  });

  it('disables booking when the event is sold out', () => {
    render(<EventCard event={makeEvent({ seatsAvailable: 0 })} isAdmin={false} {...handlers()} />);

    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables booking when the event has already started', () => {
    render(<EventCard event={makeEvent({ startsAt: daysFromNow(-0.01) })} isAdmin={false} {...handlers()} />);

    expect(screen.getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('warns when only a few seats remain', () => {
    render(<EventCard event={makeEvent({ seatsAvailable: 3 })} isAdmin={false} {...handlers()} />);

    expect(screen.getByText(/only 3 seats left/i)).toBeInTheDocument();
  });

  it('hides admin actions from regular users', () => {
    render(<EventCard event={makeEvent()} isAdmin={false} {...handlers()} />);

    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('gives admins edit, add-seats and delete actions', async () => {
    const event = makeEvent({ name: 'Admin Show' });
    const h = handlers();
    render(<EventCard event={event} isAdmin {...h} />);

    await userEvent.click(screen.getByRole('button', { name: /edit admin show/i }));
    await userEvent.click(screen.getByRole('button', { name: /add seats to admin show/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete admin show/i }));

    expect(h.onEdit).toHaveBeenCalledWith(event);
    expect(h.onAddSeats).toHaveBeenCalledWith(event);
    expect(h.onDelete).toHaveBeenCalledWith(event);
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeEvent } from '../test/fixtures';
import { BookingDialog } from './BookingDialog';

describe('BookingDialog', () => {
  it('starts at one ticket and shows the total', () => {
    render(<BookingDialog event={makeEvent({ ticketPrice: 20 })} onClose={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.getByLabelText(/number of tickets/i)).toHaveTextContent('1');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹20.00');
  });

  it('updates the total as tickets change and respects the seats available', async () => {
    render(<BookingDialog event={makeEvent({ ticketPrice: 20, seatsAvailable: 2 })} onClose={vi.fn()} onConfirm={vi.fn()} />);
    const more = screen.getByRole('button', { name: /add a ticket/i });

    await userEvent.click(more);

    expect(screen.getByLabelText(/number of tickets/i)).toHaveTextContent('2');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹40.00');
    expect(more).toBeDisabled();
    expect(screen.getByRole('button', { name: /remove a ticket/i })).toBeEnabled();
  });

  it('cannot go below one ticket', () => {
    render(<BookingDialog event={makeEvent()} onClose={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.getByRole('button', { name: /remove a ticket/i })).toBeDisabled();
  });

  it('confirms with the chosen number of tickets', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<BookingDialog event={makeEvent()} onClose={vi.fn()} onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));
    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(onConfirm).toHaveBeenCalledWith(3);
  });

  it('shows the server’s error and stays open when booking fails', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('Only 1 seat available for this event'));
    render(<BookingDialog event={makeEvent()} onClose={vi.fn()} onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat available for this event');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes on Cancel', async () => {
    const onClose = vi.fn();
    render(<BookingDialog event={makeEvent()} onClose={onClose} onConfirm={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(onClose).toHaveBeenCalled();
  });
});

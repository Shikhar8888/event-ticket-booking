import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { daysFromNow, fakeApi, makeBooking, regularUser } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { MyBookingsPage } from './MyBookingsPage';

describe('MyBookingsPage', () => {
  it('lists the user’s bookings with tickets, total and status', async () => {
    const booking = makeBooking({ tickets: 3, totalPrice: 75, event: { ...makeBooking().event, name: 'Jazz Night' } });
    const api = fakeApi({ myBookings: vi.fn().mockResolvedValue([booking]) });
    renderWithProviders(<MyBookingsPage />, { api, user: regularUser });

    const item = (await screen.findByRole('heading', { name: 'Jazz Night' })).closest('li')!;
    expect(within(item).getByText(/3 tickets/i)).toBeInTheDocument();
    expect(within(item).getByText('₹75.00')).toBeInTheDocument();
    expect(within(item).getByText(/confirmed/i)).toBeInTheDocument();
  });

  it('shows an empty state with a link to browse events', async () => {
    const api = fakeApi({ myBookings: vi.fn().mockResolvedValue([]) });
    renderWithProviders(<MyBookingsPage />, { api, user: regularUser });

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('only offers Cancel on bookings that can still be cancelled', async () => {
    const base = makeBooking().event;
    const api = fakeApi({
      myBookings: vi.fn().mockResolvedValue([
        makeBooking({ event: { ...base, name: 'Upcoming' } }),
        makeBooking({ status: 'cancelled', cancelledAt: daysFromNow(-1), event: { ...base, name: 'Already cancelled' } }),
        makeBooking({ event: { ...base, name: 'In the past', startsAt: daysFromNow(-2) } }),
      ]),
    });
    renderWithProviders(<MyBookingsPage />, { api, user: regularUser });

    const itemFor = async (name: string) => (await screen.findByRole('heading', { name })).closest('li')!;
    expect(within(await itemFor('Upcoming')).getByRole('button', { name: /cancel booking/i })).toBeEnabled();
    expect(within(await itemFor('Already cancelled')).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(within(await itemFor('In the past')).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('cancels a booking after confirmation and shows it as cancelled', async () => {
    const booking = makeBooking({ event: { ...makeBooking().event, name: 'Rock Night' } });
    const api = fakeApi({
      myBookings: vi.fn().mockResolvedValue([booking]),
      cancelBooking: vi.fn().mockResolvedValue({ ...booking, status: 'cancelled', cancelledAt: new Date().toISOString() }),
    });
    const { user } = renderWithProviders(<MyBookingsPage />, { api, user: regularUser });
    const item = (await screen.findByRole('heading', { name: 'Rock Night' })).closest('li')!;

    await user.click(within(item).getByRole('button', { name: /cancel booking/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /yes, cancel/i }));

    expect(api.cancelBooking).toHaveBeenCalledWith(booking.id);
    expect(await within(item).findByText(/^cancelled$/i)).toBeInTheDocument();
    expect(within(item).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});

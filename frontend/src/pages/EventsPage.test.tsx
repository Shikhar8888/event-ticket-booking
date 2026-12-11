import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adminUser, fakeApi, makeBooking, makeEvent, regularUser } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { EventsPage } from './EventsPage';

describe('EventsPage', () => {
  it('lists upcoming events', async () => {
    const api = fakeApi({ listEvents: vi.fn().mockResolvedValue([makeEvent({ name: 'Rock Night' }), makeEvent({ name: 'Hamlet' })]) });
    renderWithProviders(<EventsPage />, { api, user: regularUser });

    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hamlet' })).toBeInTheDocument();
  });

  it('shows a friendly empty state', async () => {
    const api = fakeApi({ listEvents: vi.fn().mockResolvedValue([]) });
    renderWithProviders(<EventsPage />, { api, user: regularUser });

    expect(await screen.findByText(/no events/i)).toBeInTheDocument();
  });

  it('shows an error when events cannot be loaded', async () => {
    const api = fakeApi({ listEvents: vi.fn().mockRejectedValue(new Error('Unable to reach the server')) });
    renderWithProviders(<EventsPage />, { api, user: regularUser });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to reach the server');
  });

  it('searches with the entered text and filters', async () => {
    const api = fakeApi({
      listEvents: vi.fn().mockResolvedValue([makeEvent({ name: 'Rock Night' })]),
      searchEvents: vi.fn().mockResolvedValue([makeEvent({ name: 'Derby' })]),
    });
    const { user } = renderWithProviders(<EventsPage />, { api, user: regularUser });
    await screen.findByRole('heading', { name: 'Rock Night' });

    await user.type(screen.getByLabelText(/search events/i), 'derby');
    await user.selectOptions(screen.getByLabelText(/category/i), 'sports');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('heading', { name: 'Derby' })).toBeInTheDocument();
    expect(api.searchEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'derby', category: 'sports', maxPrice: '100' }),
    );
  });

  it('filters by category with one click on a chip', async () => {
    const api = fakeApi({
      listEvents: vi.fn().mockResolvedValue([makeEvent()]),
      searchEvents: vi.fn().mockResolvedValue([]),
    });
    const { user } = renderWithProviders(<EventsPage />, { api, user: regularUser });
    await screen.findAllByRole('article');

    await user.click(screen.getByRole('button', { name: /^theatre$/i }));

    await waitFor(() => expect(api.searchEvents).toHaveBeenCalledWith(expect.objectContaining({ category: 'theatre' })));
  });

  it('books tickets and updates the seats left', async () => {
    const event = makeEvent({ name: 'Rock Night', seatsAvailable: 10, ticketPrice: 20 });
    const api = fakeApi({
      listEvents: vi
        .fn()
        .mockResolvedValueOnce([event])
        .mockResolvedValue([{ ...event, seatsAvailable: 8 }]),
      bookEvent: vi.fn().mockResolvedValue(makeBooking({ tickets: 2 })),
    });
    const { user } = renderWithProviders(<EventsPage />, { api, user: regularUser });
    const card = (await screen.findByRole('heading', { name: 'Rock Night' })).closest('article')!;

    await user.click(within(card).getByRole('button', { name: /book tickets/i }));
    await user.click(screen.getByRole('button', { name: /add a ticket/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(api.bookEvent).toHaveBeenCalledWith(event.id, 2);
    expect(await screen.findByText(/booked 2 tickets for rock night/i)).toBeInTheDocument();
    expect(await within(card).findByText(/8 seats left/i)).toBeInTheDocument();
  });

  it('lets admins create events', async () => {
    const api = fakeApi({ listEvents: vi.fn().mockResolvedValue([]) });
    const { user } = renderWithProviders(<EventsPage />, { api, user: adminUser });

    await user.click(await screen.findByRole('button', { name: /new event/i }));

    expect(screen.getByRole('dialog', { name: /new event/i })).toBeInTheDocument();
  });

  it('does not show admin tools to regular users', async () => {
    const api = fakeApi({ listEvents: vi.fn().mockResolvedValue([makeEvent()]) });
    renderWithProviders(<EventsPage />, { api, user: regularUser });
    await screen.findAllByRole('article');

    expect(screen.queryByRole('button', { name: /new event/i })).not.toBeInTheDocument();
  });

  it('lets an admin delete an event after confirming', async () => {
    const event = makeEvent({ name: 'Doomed Gig' });
    const api = fakeApi({
      listEvents: vi.fn().mockResolvedValueOnce([event]).mockResolvedValue([]),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    });
    const { user } = renderWithProviders(<EventsPage />, { api, user: adminUser });

    await user.click(await screen.findByRole('button', { name: /delete doomed gig/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^delete event$/i }));

    expect(api.deleteEvent).toHaveBeenCalledWith(event.id);
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Doomed Gig' })).not.toBeInTheDocument());
  });

  it('lets an admin add seats', async () => {
    const event = makeEvent({ name: 'Popular Show', seatsAvailable: 0 });
    const api = fakeApi({
      listEvents: vi.fn().mockResolvedValueOnce([event]).mockResolvedValue([{ ...event, seatsAvailable: 50 }]),
      addSeats: vi.fn().mockResolvedValue({ ...event, seatsAvailable: 50 }),
    });
    const { user } = renderWithProviders(<EventsPage />, { api, user: adminUser });

    await user.click(await screen.findByRole('button', { name: /add seats to popular show/i }));
    await user.clear(screen.getByLabelText(/seats to add/i));
    await user.type(screen.getByLabelText(/seats to add/i), '50');
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));

    expect(api.addSeats).toHaveBeenCalledWith(event.id, 50);
    expect(await screen.findByText(/50 seats left/i)).toBeInTheDocument();
  });
});

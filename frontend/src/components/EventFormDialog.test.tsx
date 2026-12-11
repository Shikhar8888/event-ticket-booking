import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeEvent } from '../test/fixtures';
import { EventFormDialog } from './EventFormDialog';

describe('EventFormDialog', () => {
  it('creates an event from the filled-in form', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EventFormDialog onClose={vi.fn()} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/event code/i), 'rock-1');
    await userEvent.type(screen.getByLabelText(/^name/i), 'Rock Night');
    await userEvent.type(screen.getByLabelText(/venue/i), 'Arena');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'sports');
    await userEvent.type(screen.getByLabelText(/date and time/i), '2031-05-04T19:30');
    await userEvent.type(screen.getByLabelText(/ticket price/i), '45.5');
    await userEvent.type(screen.getByLabelText(/seats available/i), '120');
    await userEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      code: 'ROCK-1',
      name: 'Rock Night',
      venue: 'Arena',
      category: 'sports',
      startsAt: new Date('2031-05-04T19:30').toISOString(),
      ticketPrice: 45.5,
      seatsAvailable: 120,
      description: '',
    });
  });

  it('prefills the form when editing and saves changes', async () => {
    const event = makeEvent({ name: 'Old Name', code: 'OLD-1', ticketPrice: 10 });
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EventFormDialog event={event} onClose={vi.fn()} onSubmit={onSubmit} />);

    expect(screen.getByLabelText(/event code/i)).toHaveValue('OLD-1');
    await userEvent.clear(screen.getByLabelText(/^name/i));
    await userEvent.type(screen.getByLabelText(/^name/i), 'New Name');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Name', code: 'OLD-1', ticketPrice: 10 }));
  });

  it('shows the server error, e.g. a duplicate event code', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Event code "ROCK-1" already exists'));
    render(<EventFormDialog event={makeEvent()} onClose={vi.fn()} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event code "ROCK-1" already exists');
  });
});

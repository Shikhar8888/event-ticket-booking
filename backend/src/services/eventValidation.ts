import { ValidationError } from '../errors';
import { CATEGORIES, type Category, type EventFields } from '../repositories/eventRepository';
import { requireString, type Body } from '../validation';

/**
 * Turns an untrusted request body into event fields.
 * In 'create' mode every required field must be present; in 'update' mode
 * only the fields present in the body are validated and returned.
 */
export function parseEventFields(body: Body, mode: 'create', now: Date): EventFields;
export function parseEventFields(body: Body, mode: 'update', now: Date): Partial<EventFields>;
export function parseEventFields(body: Body, mode: 'create' | 'update', now: Date): Partial<EventFields> {
  const fields: Partial<EventFields> = {};
  const include = (key: keyof EventFields) => mode === 'create' || body[key] !== undefined;

  if (include('code')) fields.code = parseCode(body);
  if (include('name')) fields.name = requireString(body, 'name', 'Name', 150);
  if (include('venue')) fields.venue = requireString(body, 'venue', 'Venue', 150);
  if (include('category')) fields.category = parseCategory(body.category);
  if (include('startsAt')) fields.startsAt = parseStartsAt(body.startsAt, now);
  if (include('ticketPrice')) fields.ticketPrice = parsePrice(body.ticketPrice);
  if (include('seatsAvailable')) fields.seatsAvailable = parseSeats(body.seatsAvailable);
  if (include('description')) fields.description = parseDescription(body.description);

  return fields;
}

function parseCode(body: Body): string {
  const code = requireString(body, 'code', 'Event code', 30).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-_]*$/.test(code)) {
    throw new ValidationError('Event code may only contain letters, numbers, hyphens and underscores');
  }
  return code;
}

function parseCategory(value: unknown): Category {
  const category = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    throw new ValidationError(`Category must be one of: ${CATEGORIES.join(', ')}`);
  }
  return category as Category;
}

function parseStartsAt(value: unknown, now: Date): string {
  const date = typeof value === 'string' ? new Date(value) : new Date(NaN);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError('Event date and time must be a valid ISO 8601 date');
  }
  if (date.getTime() <= now.getTime()) {
    throw new ValidationError('Event date and time must be in the future');
  }
  return date.toISOString();
}

function parsePrice(value: unknown): number {
  const valid =
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1_000_000 &&
    Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
  if (!valid) {
    throw new ValidationError('Ticket price must be a non-negative number with at most 2 decimal places');
  }
  return value;
}

function parseSeats(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 1_000_000) {
    throw new ValidationError('Seats available must be a whole number of 0 or more');
  }
  return value as number;
}

function parseDescription(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new ValidationError('Description must be text');
  if (value.length > 2000) throw new ValidationError('Description must be at most 2000 characters');
  return value.trim();
}

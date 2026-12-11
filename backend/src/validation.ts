import { NotFoundError, ValidationError } from './errors';

/** A request body after JSON parsing: we never trust its shape. */
export type Body = Record<string, unknown>;

export function asBody(value: unknown): Body {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Body) : {};
}

/** Returns a trimmed, non-empty string or throws a ValidationError naming the field. */
export function requireString(body: Body, field: string, label = field, maxLength = 200): string {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${label} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new ValidationError(`${label} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireEmail(body: Body, field = 'email'): string {
  const email = requireString(body, field, 'Email').toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new ValidationError('Email must be a valid email address');
  return email;
}

/** Parses a route `:id` parameter. Anything that isn't a positive integer can't exist, so it's a 404. */
export function parseId(raw: unknown, resource: string): number {
  const id = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id) || id < 1) throw new NotFoundError(`${resource} not found`);
  return id;
}

/** Reads a positive whole number from the body, e.g. `{ "tickets": 2 }`. */
export function requirePositiveInteger(body: Body, field: string, label: string): number {
  const value = body[field];
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new ValidationError(`${label} must be a whole number of at least 1`);
  }
  return value as number;
}

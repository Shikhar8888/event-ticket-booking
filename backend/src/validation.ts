import { ValidationError } from './errors';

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

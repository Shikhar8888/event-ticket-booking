import { ValidationError } from '../errors';
import { CATEGORIES, type Category, type EventSearchFilters } from '../repositories/eventRepository';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const END_OF_DAY_MS = 24 * 60 * 60 * 1000 - 1;

/** Reads a single string query parameter, ignoring repeated or empty values. */
function text(query: Record<string, unknown>, key: string): string | undefined {
  const value = query[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/**
 * Parses a date filter. A date-only `to` (e.g. 2030-03-10) means "until the end of that day",
 * so a from/to pair with the same date returns that day's events.
 */
function date(query: Record<string, unknown>, key: 'from' | 'to'): string | undefined {
  const raw = text(query, key);
  if (raw === undefined) return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`"${key}" must be a valid date (YYYY-MM-DD or ISO 8601)`);
  }
  if (key === 'to' && DATE_ONLY.test(raw)) parsed.setTime(parsed.getTime() + END_OF_DAY_MS);
  return parsed.toISOString();
}

function price(query: Record<string, unknown>, key: 'minPrice' | 'maxPrice'): number | undefined {
  const raw = text(query, key);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`"${key}" must be a number of 0 or more`);
  }
  return value;
}

function category(query: Record<string, unknown>): Category | undefined {
  const raw = text(query, 'category')?.toLowerCase();
  if (raw === undefined) return undefined;
  if (!(CATEGORIES as readonly string[]).includes(raw)) {
    throw new ValidationError(`"category" must be one of: ${CATEGORIES.join(', ')}`);
  }
  return raw as Category;
}

/** Validates the query string of GET /api/events/search. */
export function parseSearchFilters(query: Record<string, unknown>): EventSearchFilters {
  const filters: EventSearchFilters = {
    q: text(query, 'q'),
    name: text(query, 'name'),
    venue: text(query, 'venue'),
    category: category(query),
    from: date(query, 'from'),
    to: date(query, 'to'),
    minPrice: price(query, 'minPrice'),
    maxPrice: price(query, 'maxPrice'),
  };

  if (filters.from && filters.to && filters.from > filters.to) {
    throw new ValidationError('"from" must be on or before "to"');
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    throw new ValidationError('"minPrice" must be less than or equal to "maxPrice"');
  }
  return filters;
}

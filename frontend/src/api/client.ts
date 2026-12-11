import type { AuthResponse, Booking, EventInput, EventItem, SearchFilters } from './types';

/** An error response from the API (or a network failure, with status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiOptions {
  /** Origin of the backend; empty means "same origin" (the Vite dev proxy). */
  baseUrl?: string;
  getToken: () => string | null;
  /** Called when a request that carried a token is rejected with 401 (expired or revoked session). */
  onUnauthorized?: () => void;
  fetch?: typeof fetch;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Thin typed wrapper around the REST API. One function per endpoint. */
export function createApi({ baseUrl = '', getToken, onUnauthorized, fetch: fetchImpl = fetch }: ApiOptions) {
  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection and try again.');
    }

    if (response.status === 204) return undefined as T;
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && token) onUnauthorized?.();
      const error = payload?.error ?? {};
      throw new ApiError(response.status, error.code ?? 'HTTP_ERROR', error.message ?? `Request failed (${response.status})`);
    }
    return payload as T;
  }

  return {
    register: (input: { name: string; email: string; password: string }) =>
      request<AuthResponse>('POST', '/api/auth/register', input),
    login: (input: { email: string; password: string }) => request<AuthResponse>('POST', '/api/auth/login', input),

    listEvents: () => request<EventItem[]>('GET', '/api/events'),
    searchEvents: (filters: SearchFilters) => request<EventItem[]>('GET', `/api/events/search${toQuery(filters)}`),
    createEvent: (input: EventInput) => request<EventItem>('POST', '/api/events', input),
    updateEvent: (id: number, input: Partial<EventInput>) => request<EventItem>('PUT', `/api/events/${id}`, input),
    deleteEvent: (id: number) => request<void>('DELETE', `/api/events/${id}`),
    addSeats: (id: number, seats: number) => request<EventItem>('POST', `/api/events/${id}/add-seats`, { seats }),

    bookEvent: (id: number, tickets: number) => request<Booking>('POST', `/api/events/${id}/book`, { tickets }),
    myBookings: () => request<Booking[]>('GET', '/api/bookings/me'),
    cancelBooking: (id: number) => request<Booking>('POST', `/api/bookings/${id}/cancel`),
  };
}

export type Api = ReturnType<typeof createApi>;

/** Turns filters into "?a=1&b=2", dropping empty values and trimming text. */
function toQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text) params.set(key, text);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

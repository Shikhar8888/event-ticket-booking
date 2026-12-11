import type { User } from '../api/types';

/** What we persist after logging in: the JWT and the user it belongs to. */
export interface Session {
  token: string;
  user: User;
}

const STORAGE_KEY = 'stagepass.session';

/** Fired on window when the API rejects our token, so the UI can log out. */
export const SESSION_EXPIRED_EVENT = 'stagepass:session-expired';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    return typeof parsed.token === 'string' && parsed.user ? (parsed as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

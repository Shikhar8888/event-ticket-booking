import { useEffect, useState } from 'react';

const NOW_REFRESH_MS = 30_000;

/** The current time, re-rendering every `intervalMs` so time-based UI (Book/Cancel) stays correct. */
export function useNow(intervalMs = NOW_REFRESH_MS): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

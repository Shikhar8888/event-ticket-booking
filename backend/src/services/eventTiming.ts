/**
 * An event counts as started from its start time onwards. Bookings and
 * cancellations are only allowed while this is false.
 */
export function hasStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

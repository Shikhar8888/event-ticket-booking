/**
 * Abstraction over "the current time" so business rules that depend on it
 * (no booking past events, no cancelling started events) can be tested
 * deterministically.
 */
export interface Clock {
  now(): Date;
}

/** Production clock backed by the system time. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** Test clock whose time can be set explicitly. */
export class MutableClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current);
  }

  set(date: Date): void {
    this.current = new Date(date);
  }
}
